
import { useEffect, useState } from "react";

import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
} from "firebase/firestore";

import { db, auth } from "../firebase/firebase";
import { useNavigate } from "react-router-dom";
import "../styles/Chats.css";

function Chats() {
  const navigate = useNavigate();

  const [chats, setChats] = useState([]);
  const [giftStatus, setGiftStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setError("Please log in to view your chats.");
      setLoading(false);
      return;
    }

    const chatsQuery = query(
      collection(db, "chats"),
      where("participants", "array-contains", currentUser.uid)
    );

    const giftUnsubscribers = new Map();
    let active = true;

    const unsubscribeChats = onSnapshot(
      chatsQuery,
      (snapshot) => {
        const chatList = snapshot.docs.map((chatDoc) => ({
          id: chatDoc.id,
          ...chatDoc.data(),
        }));

        chatList.sort((a, b) => {
          const timeA = a.lastMessageAt?.toMillis?.() || 0;
          const timeB = b.lastMessageAt?.toMillis?.() || 0;
          return timeB - timeA;
        });

        setChats(chatList);
        setLoading(false);
        setError("");

        // Get all gift IDs currently used by chats.
        const giftIds = new Set(
          chatList
            .map((chat) => chat.giftId)
            .filter(Boolean)
        );

        // Remove listeners for gifts no longer in the chat list.
        giftUnsubscribers.forEach((unsubscribe, giftId) => {
          if (!giftIds.has(giftId)) {
            unsubscribe();
            giftUnsubscribers.delete(giftId);
          }
        });

        // Listen for deletion of each original gift listing.
        giftIds.forEach((giftId) => {
          if (giftUnsubscribers.has(giftId)) return;

          const giftRef = doc(db, "gifts", giftId);

          const unsubscribeGift = onSnapshot(
            giftRef,
            (giftSnapshot) => {
              if (!active) return;

              setGiftStatus((previous) => ({
                ...previous,
                [giftId]: !giftSnapshot.exists(),
              }));
            },
            (err) => {
              console.error(
                "Error checking gift listing:",
                err
              );
            }
          );

          giftUnsubscribers.set(giftId, unsubscribeGift);
        });
      },
      (err) => {
        console.error("Error loading chats:", err);

        setError("Unable to load chats. Please try again.");
        setLoading(false);
      }
    );

    return () => {
      active = false;
      unsubscribeChats();

      giftUnsubscribers.forEach((unsubscribe) => {
        unsubscribe();
      });

      giftUnsubscribers.clear();
    };
  }, []);

  const formatTime = (timestamp) => {
    if (!timestamp?.toDate) return "";

    return timestamp.toDate().toLocaleString([], {
      dateStyle: "short",
      timeStyle: "short",
    });
  };

  return (
    <div className="chats-page">
      <button
        className="requests-back-button"
        onClick={() => navigate("/home")}
      >
        ← Back to Home
      </button>
      <div className="chats-container">

        <div className="chats-header">
          <h1>My Chats</h1>
          <p>Your accepted gift exchanges appear here.</p>
        </div>

        {loading && (
          <p className="chats-message">
            Loading your chats...
          </p>
        )}

        {error && (
          <p className="chats-error">{error}</p>
        )}

        {!loading && !error && chats.length === 0 && (
          <div className="chats-empty">
            <h2>No conversations yet</h2>
            <p>
              Once a gift exchange request is accepted,
              your conversation will appear here.
            </p>
          </div>
        )}

        {!loading && chats.length > 0 && (
          <div className="chats-list">

            {chats.map((chat) => {
              const chatClosed =
                giftStatus[chat.giftId] === true;

              return (
                <div className="chat-card" key={chat.id}>

                  <div className="chat-card-info">

                    <h3>
                      {chat.giftName || "Gift Exchange"}
                    </h3>

                    {chatClosed ? (
                      <>
                        <p className="chat-closed-description">
                          This gift listing has been deleted
                          by its owner.
                        </p>

                        <span className="chat-time">
                          Conversation unavailable
                        </span>
                      </>
                    ) : (
                      <>
                        <p className="chat-last-message">
                          {chat.lastMessage ||
                            "Start your conversation"}
                        </p>

                        <span className="chat-time">
                          {formatTime(chat.lastMessageAt)}
                        </span>
                      </>
                    )}

                  </div>

                  {chatClosed ? (
                    <span className="chat-closed-badge">
                      Chat Closed
                    </span>
                  ) : (
                    <button
                      className="open-chat-button"
                      onClick={() =>
                        navigate(`/chat/${chat.id}`)
                      }
                    >
                      Open Chat
                    </button>
                  )}

                </div>
              );
            })}

          </div>
        )}

      </div>
    </div>
  );
}

export default Chats;
