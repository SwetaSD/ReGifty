
import { useEffect, useState, useRef } from "react";

import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  getDocs,
  addDoc,
  setDoc,
  doc,
  updateDoc,
  writeBatch,
  serverTimestamp,
  runTransaction,
} from "firebase/firestore";

import { db, auth } from "../firebase/firebase";
import { useParams, useNavigate } from "react-router-dom";
import "../styles/ChatWindow.css";

function ChatWindow() {
  const { chatId } = useParams();
  const navigate = useNavigate();

  const [chat, setChat] = useState(null);
  const [requestData, setRequestData] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");

  const [loading, setLoading] = useState(true);
  const [chatError, setChatError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [confirmationError, setConfirmationError] = useState("");

  const [confirming, setConfirming] = useState(false);

  const [giftDeleted, setGiftDeleted] = useState(null);

  const [giftCheckComplete, setGiftCheckComplete] = useState(false);
  const [requestCheckComplete, setRequestCheckComplete] = useState(false);

  const messagesEndRef = useRef(null);

  // CHECK WHETHER CHAT IS CLOSED
  const isChatClosed =
    chat?.isClosed === true ||
    requestData?.listingDeleted === true ||
    giftDeleted === true;

  const closureChecksComplete =
    giftCheckComplete && requestCheckComplete;

  // CREATE ADMIN TICKET IF IT DOES NOT ALREADY EXIST
  const ensureAdminTicket = async (request, chatData) => {
    if (
      !request ||
      request.status !== "Confirmed" ||
      !chatData?.giftId
    ) {
      return;
    }

    const currentUser = auth.currentUser;

    if (!currentUser) return;

    if (
      currentUser.uid !== request.requesterUid &&
      currentUser.uid !== request.ownerUid
    ) {
      return;
    }

    const requestId = request.id;
    const ticketRef = doc(db, "adminTickets", requestId);

    await runTransaction(db, async (transaction) => {
      // READ FIRST
      const ticketSnapshot = await transaction.get(ticketRef);

      // DO NOT CREATE DUPLICATES
      if (ticketSnapshot.exists()) {
        return;
      }

      // CREATE TICKET ONLY AFTER EXCHANGE CONFIRMATION
      transaction.set(ticketRef, {
        requestId,
        giftId: request.giftId,
        chatId: requestId,
        requesterUid: request.requesterUid,
        ownerUid: request.ownerUid,
        createdAt: serverTimestamp(),
      });
    });
  };

  // 1. LOAD AND VERIFY CHAT
  useEffect(() => {
    const currentUser = auth.currentUser;

    setLoading(true);
    setChat(null);
    setRequestData(null);
    setMessages([]);
    setMessageText("");

    setChatError("");
    setMessageError("");
    setConfirmationError("");

    setGiftDeleted(null);
    setGiftCheckComplete(false);
    setRequestCheckComplete(false);

    if (!currentUser) {
      setChatError("Please log in to access this chat.");
      setLoading(false);
      return;
    }

    const chatRef = doc(db, "chats", chatId);

    const unsubscribeChat = onSnapshot(
      chatRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setChat(null);
          setChatError(
            "This conversation is no longer available."
          );
          setLoading(false);
          return;
        }

        const chatData = snapshot.data();

        if (!chatData.participants?.includes(currentUser.uid)) {
          setChat(null);
          setChatError(
            "You are not authorized to access this conversation."
          );
          setLoading(false);
          return;
        }

        setChat({
          id: snapshot.id,
          ...chatData,
        });

        setChatError("");
        setLoading(false);
      },
      (err) => {
        console.error(
          "Error loading conversation:",
          err.code,
          err.message
        );

        setChatError(
          err.code === "permission-denied"
            ? "You do not have permission to access this conversation."
            : "Unable to load this conversation. Please try again."
        );

        setLoading(false);
      }
    );

    return () => unsubscribeChat();
  }, [chatId]);

  // 2. CHECK WHETHER THE ORIGINAL GIFT STILL EXISTS
  useEffect(() => {
    if (!chat || chat.id !== chatId) return;

    if (!chat.giftId) {
      setGiftDeleted(false);
      setGiftCheckComplete(true);
      return;
    }

    setGiftCheckComplete(false);

    const giftRef = doc(db, "gifts", chat.giftId);

    const unsubscribeGift = onSnapshot(
      giftRef,
      (snapshot) => {
        setGiftDeleted(!snapshot.exists());
        setGiftCheckComplete(true);
      },
      (err) => {
        console.error("Error checking gift listing:", err);
        setGiftCheckComplete(true);
      }
    );

    return () => unsubscribeGift();
  }, [chat?.id, chat?.giftId, chatId]);

  // 3. LIVE EXCHANGE REQUEST STATUS
  useEffect(() => {
    if (!chat || chat.id !== chatId) return;

    setRequestCheckComplete(false);

    const requestId = chat.requestId || chatId;
    const requestRef = doc(db, "requests", requestId);

    const unsubscribeRequest = onSnapshot(
      requestRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const updatedRequest = {
            id: snapshot.id,
            ...snapshot.data(),
          };

          setRequestData(updatedRequest);
          setConfirmationError("");

          // AUTOMATICALLY RETRY TICKET CREATION
          // WHEN A CONFIRMED CHAT IS OPENED OR UPDATED.
          if (updatedRequest.status === "Confirmed") {
            ensureAdminTicket(updatedRequest, chat).catch(
              (err) => {
                console.error(
                  "Unable to create admin ticket:",
                  err.code,
                  err.message
                );

                setConfirmationError(
                  "Your exchange is confirmed, but the admin ticket could not be created yet. Please reopen this chat to retry."
                );
              }
            );
          }
        } else {
          setRequestData(null);
          setConfirmationError(
            "The exchange request record is unavailable."
          );
        }

        setRequestCheckComplete(true);
      },
      (err) => {
        console.error(
          "Error loading exchange status:",
          err.code,
          err.message
        );

        setConfirmationError(
          "Unable to load exchange confirmation status."
        );

        setRequestCheckComplete(true);
      }
    );

    return () => unsubscribeRequest();
  }, [chat?.id, chatId]);

  // 4. LOAD MESSAGES FOR BOTH OPEN AND CLOSED CHATS
  useEffect(() => {
    if (!chat || chat.id !== chatId) return;

    if (!closureChecksComplete) return;

    setMessageError("");

    const messagesQuery = query(
      collection(db, "chats", chatId, "messages"),
      orderBy("createdAt", "asc")
    );

    const unsubscribeMessages = onSnapshot(
      messagesQuery,
      (snapshot) => {
        setMessages(
          snapshot.docs.map((messageDoc) => ({
            id: messageDoc.id,
            ...messageDoc.data(),
          }))
        );

        setMessageError("");
      },
      (err) => {
        console.error(
          "Error loading messages:",
          err.code,
          err.message
        );

        setMessageError(
          err.code === "permission-denied"
            ? "You do not have permission to access these messages."
            : "Unable to load messages. Please try again."
        );
      }
    );

    return () => unsubscribeMessages();
  }, [
    chat?.id,
    chatId,
    closureChecksComplete,
  ]);

  // 5. AUTO-SCROLL TO LATEST MESSAGE
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages]);

  // 6. SEND CHAT MESSAGE
  const handleSendMessage = async (event) => {
    event.preventDefault();

    const text = messageText.trim();
    const currentUser = auth.currentUser;

    if (!text || !currentUser || !chat) return;

    if (!closureChecksComplete || isChatClosed) {
      setMessageError(
        "This chat is closed. You can no longer send messages."
      );
      return;
    }

    try {
      setMessageText("");
      setMessageError("");

      const chatRef = doc(db, "chats", chatId);

      const messagesRef = collection(
        db,
        "chats",
        chatId,
        "messages"
      );

      await addDoc(messagesRef, {
        type: "text",
        text,
        senderUid: currentUser.uid,
        createdAt: serverTimestamp(),
      });

      await updateDoc(chatRef, {
        lastMessage: text,
        lastMessageAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Error sending message:", err);

      setMessageError(
        "Message could not be sent. The chat may have been closed."
      );

      setMessageText(text);
    }
  };

  // 7. BUYER AND SELLER CONFIRM THEIR OWN APPROVAL
  const handleConfirmExchange = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser || !requestData || confirming) {
      return;
    }

    if (!closureChecksComplete || isChatClosed) {
      setConfirmationError(
        "This listing is no longer available. Exchange confirmation is unavailable."
      );
      return;
    }

    let exchangeFinalized = false;
    let ticketCreationFailed = false;

    try {
      setConfirming(true);
      setConfirmationError("");

      const requestId = requestData.id;
      const requestRef = doc(db, "requests", requestId);
      const giftRef = doc(db, "gifts", chat.giftId);

      // ATOMIC SINGLE-WINNER TRANSACTION
      exchangeFinalized = await runTransaction(
        db,
        async (transaction) => {
          const requestSnapshot = await transaction.get(requestRef);
          const giftSnapshot = await transaction.get(giftRef);

          if (!requestSnapshot.exists()) {
            throw new Error("Exchange request not found.");
          }

          if (!giftSnapshot.exists()) {
            throw new Error("This gift listing has been deleted.");
          }

          const data = requestSnapshot.data();
          const gift = giftSnapshot.data();

          if (data.listingDeleted === true) {
            throw new Error(
              "This listing has been deleted. Exchange confirmation is no longer available."
            );
          }

          if (data.status !== "Accepted") {
            throw new Error(
              "This exchange is no longer awaiting confirmation."
            );
          }

          if (
            gift.status !== "Available" ||
            gift.exchangeConfirmed === true
          ) {
            throw new Error(
              "This gift has already been confirmed with another user."
            );
          }

          let ownField;
          let otherField;
          let notificationField;

          if (currentUser.uid === data.requesterUid) {
            // BUYER CONFIRMS: NOTIFY SELLER
            ownField = "buyerConfirmed";
            otherField = "sellerConfirmed";
            notificationField = "sellerNotificationRead";
          } else if (currentUser.uid === data.ownerUid) {
            // SELLER CONFIRMS: NOTIFY BUYER
            ownField = "sellerConfirmed";
            otherField = "buyerConfirmed";
            notificationField = "buyerNotificationRead";
          } else {
            throw new Error("You are not part of this exchange.");
          }

          if (data[ownField] === true) {
            throw new Error("You have already confirmed this exchange.");
          }

          const changes = {
            [ownField]: true,
            [notificationField]: false,
            updatedAt: serverTimestamp(),
          };

          const otherPersonAlreadyConfirmed =
            data[otherField] === true;

          if (!otherPersonAlreadyConfirmed) {
            transaction.update(requestRef, {
              ...changes,
              status: "Accepted",
            });

            return false;
          }

          // BOTH PEOPLE HAVE CONFIRMED
          transaction.update(requestRef, {
            ...changes,
            status: "Confirmed",
          });

          // FINALIZE THE GIFT
          transaction.update(giftRef, {
            status: "Not Available",
            exchangeConfirmed: true,
            winningRequestId: requestId,
            updatedAt: serverTimestamp(),
          });

          // ADMIN TICKET IS CREATED SEPARATELY AFTER THIS TRANSACTION.

          return true;
        }
      );

      //  CREATE ADMIN TICKET AFTER SUCCESSFUL FINALIZATION
      if (exchangeFinalized) {
        try {
          await ensureAdminTicket(
            {
              ...requestData,
              id: requestId,
              status: "Confirmed",
            },
            chat
          );
        } catch (ticketError) {
          ticketCreationFailed = true;

          console.error(
            "Exchange finalized, but admin ticket creation failed:",
            ticketError.code,
            ticketError.message
          );
        }

        // FIND ALL OTHER REQUESTS FOR THIS GIFT
        const relatedRequestsQuery = query(
          collection(db, "requests"),
          where("giftId", "==", chat.giftId)
        );

        const relatedRequestsSnapshot = await getDocs(
          relatedRequestsQuery
        );

        const losingRequests = relatedRequestsSnapshot.docs.filter(
          (requestDoc) =>
            requestDoc.id !== requestId &&
            requestDoc.data().status === "Accepted"
        );

        const closureText =
          "The owner has already confirmed the exchange of this gift with another user. This chat has been closed.";

        // CLOSE OTHER REQUESTS AND THEIR CHATS
        const batchSize = 200;

        for (
          let index = 0;
          index < losingRequests.length;
          index += batchSize
        ) {
          const batch = writeBatch(db);

          const currentChunk = losingRequests.slice(
            index,
            index + batchSize
          );

          currentChunk.forEach((requestDoc) => {
            const losingRequestRef = doc(
              db,
              "requests",
              requestDoc.id
            );

            const losingChatRef = doc(
              db,
              "chats",
              requestDoc.id
            );

            batch.update(losingRequestRef, {
              status: "Closed",
              closureReason:
                "Another exchange was confirmed for this gift.",

              buyerNotificationRead: false,
              sellerNotificationRead: false,

              updatedAt: serverTimestamp(),
            });

            batch.update(losingChatRef, {
              isClosed: true,
              closedAt: serverTimestamp(),
            });
          });

          await batch.commit();
        }

        // ADD AUTOMATIC SYSTEM MESSAGE TO EACH CLOSED CHAT
        await Promise.all(
          losingRequests.map((requestDoc) => {
            const closureMessageRef = doc(
              db,
              "chats",
              requestDoc.id,
              "messages",
              "system-exchange-closed"
            );

            return setDoc(closureMessageRef, {
              type: "system",
              text: closureText,
              senderUid: currentUser.uid,
              createdAt: serverTimestamp(),
            });
          })
        );

        if (ticketCreationFailed) {
          setConfirmationError(
            "Exchange confirmed successfully, but the admin ticket could not be created yet. Reopen this chat to retry."
          );
        }
      }
    } catch (err) {
      console.error("Error confirming exchange:", err);

      if (exchangeFinalized) {
        setConfirmationError(
          "Your exchange has been confirmed, but a follow-up operation failed. Please check the console for details."
        );
      } else {
        setConfirmationError(
          err.message ||
            "Unable to confirm the exchange. Please try again."
        );
      }
    } finally {
      setConfirming(false);
    }
  };

  // 8. FORMAT MESSAGE TIME
  const formatTime = (timestamp) => {
    if (!timestamp?.toDate) return "";

    return timestamp.toDate().toLocaleString([], {
      dateStyle: "short",
      timeStyle: "short",
    });
  };

  // 9. LOADING SCREEN
  if (loading) {
    return (
      <div className="chat-window-page">
        <p>Loading conversation...</p>
      </div>
    );
  }

  // 10. CHAT ACCESS ERROR
  if (chatError && !chat) {
    return (
      <div className="chat-window-page">
        <div className="chat-window-container">

          <p className="chat-window-error">
            {chatError}
          </p>

          <button onClick={() => navigate("/chats")}>
            Back to Chats
          </button>

          <button
            onClick={() => navigate("/incoming-requests")}
          >
            Back to Incoming Requests
          </button>

        </div>
      </div>
    );
  }

  if (!chat) return null;

  // WAIT FOR GIFT AND REQUEST VERIFICATION
  if (!closureChecksComplete) {
    return (
      <div className="chat-window-page">
        <div className="chat-window-container">

          <div className="chat-window-header">
            <button
              className="back-to-chats"
              onClick={() => navigate("/chats")}
            >
              ← Back
            </button>

            <div>
              <h2>{chat.giftName || "Gift Exchange"}</h2>
              <p>Checking conversation status...</p>
            </div>
          </div>

          <p>Loading conversation...</p>

        </div>
      </div>
    );
  }

  const currentUid = auth.currentUser?.uid;

  const isBuyer =
    requestData?.requesterUid === currentUid;

  const isSeller =
    requestData?.ownerUid === currentUid;

  const buyerConfirmed =
    requestData?.buyerConfirmed === true;

  const sellerConfirmed =
    requestData?.sellerConfirmed === true;

  const isExchangeConfirmed =
    requestData?.status === "Confirmed";

  const alreadyConfirmed = isBuyer
    ? buyerConfirmed
    : isSeller
    ? sellerConfirmed
    : false;

  return (
    <div className="chat-window-page">
      <div className="chat-window-container">

        {/* CHAT HEADER */}
        <div className="chat-window-header">

          <button
            className="back-to-chats"
            onClick={() => navigate("/chats")}
          >
            ← Back
          </button>

          <div>
            <h2>{chat.giftName || "Gift Exchange"}</h2>

            <p>
              {isChatClosed
                ? "Closed Conversation"
                : "ReGifty Exchange Chat"}
            </p>
          </div>

        </div>

        {/* CLOSED CHAT SCREEN */}
        {isChatClosed ? (

          <div className="chat-closed-container">

            <div className="chat-window-error">
              <h3>Chat Closed</h3>

              {requestData?.status === "Closed" ? (
                <p>
                  The owner has already confirmed the exchange
                  of this gift with another user. This chat has
                  been closed.
                </p>
              ) : (
                <p>
                  This gift listing has been deleted or removed
                  by its owner.
                </p>
              )}

              <p>
                This conversation is permanently closed.
                Messaging and exchange confirmation are
                no longer available.
              </p>
            </div>

            {/* DISPLAY SAVED CLOSURE SYSTEM MESSAGE */}
            <div className="chat-messages">

              {messages
                .filter((message) => message.type === "system")
                .map((message) => (
                  <div
                    className="system-message"
                    key={message.id}
                  >
                    {message.text}
                  </div>
                ))}

              {messageError && (
                <p className="chat-window-error">
                  {messageError}
                </p>
              )}

            </div>

            <button
              className="back-to-chats"
              onClick={() => navigate("/chats")}
            >
              Back to My Chats
            </button>

          </div>

        ) : (

          <>

            {/* EXCHANGE CONFIRMATION PANEL */}
            {requestData &&
              (requestData.status === "Accepted" ||
                requestData.status === "Confirmed") && (

              <div className="exchange-confirmation-panel">

                {isExchangeConfirmed ? (

                  <div className="exchange-confirmed-message">
                    <h4>Exchange Confirmed!</h4>
                  </div>

                ) : (

                  <>
                    {(isBuyer || isSeller) &&
                      !alreadyConfirmed && (

                      <button
                        className="chat-confirm-button"
                        onClick={handleConfirmExchange}
                        disabled={confirming}
                      >
                        {confirming
                          ? "Confirming..."
                          : "Confirm Exchange"}
                      </button>
                    )}

                    {alreadyConfirmed && (
                      <p className="chat-confirmation-waiting">
                        You have confirmed. Waiting for the
                        other person to approve.
                      </p>
                    )}
                  </>

                )}

                {confirmationError && (
                  <p className="chat-window-error">
                    {confirmationError}
                  </p>
                )}

              </div>
            )}

            {/* CHAT MESSAGES */}
            <div className="chat-messages">

              {messages.length === 0 && !messageError && (
                <p className="chat-empty-message">
                  Start your conversation! Send a message below.
                </p>
              )}

              {messages.map((message) => {
                const isOwnMessage =
                  message.senderUid === currentUid;

                if (message.type === "system") {
                  return (
                    <div
                      className="system-message"
                      key={message.id}
                    >
                      {message.text}
                    </div>
                  );
                }

                return (
                  <div
                    key={message.id}
                    className={`message-row ${
                      isOwnMessage
                        ? "own-message"
                        : "other-message"
                    }`}
                  >
                    <div className="message-bubble">

                      <p>{message.text}</p>

                      <span>
                        {formatTime(message.createdAt)}
                      </span>

                    </div>
                  </div>
                );
              })}

              <div ref={messagesEndRef} />

            </div>

            {/* MESSAGE ERROR */}
            {messageError && (
              <p className="chat-window-error">
                {messageError}
              </p>
            )}

            {/* MESSAGE INPUT */}
            <form
              className="chat-input-form"
              onSubmit={handleSendMessage}
            >

              <input
                type="text"
                value={messageText}
                onChange={(event) =>
                  setMessageText(event.target.value)
                }
                placeholder="Type your message..."
                maxLength={2000}
              />

              <button
                type="submit"
                disabled={!messageText.trim()}
              >
                Send
              </button>

            </form>

          </>
        )}

      </div>
    </div>
  );
}

export default ChatWindow;
