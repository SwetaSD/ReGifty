
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
  limit,
} from "firebase/firestore";

import { db } from "../firebase/firebase";
import "../styles/AdminTicketDetails.css";

function AdminTicketDetails() {
  const { ticketId } = useParams();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState(null);
  const [buyer, setBuyer] = useState(null);
  const [seller, setSeller] = useState(null);
  const [gift, setGift] = useState(null);
  const [request, setRequest] = useState(null);
  const [messages, setMessages] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Find a user using their Firestore document ID
  // or their firebaseUid field.
  const getUserProfile = async (uid, role) => {
    const cleanUid = String(uid || "").trim();

    if (!cleanUid) {
      console.error(`${role} UID is missing!`);
      return null;
    }

    try {
      const directRef = doc(db, "users", cleanUid);
      const directSnapshot = await getDoc(directRef);

      if (directSnapshot.exists()) {
        return directSnapshot.data();
      }

      // Fallback: search by firebaseUid.
      const userQuery = query(
        collection(db, "users"),
        where("firebaseUid", "==", cleanUid),
        limit(1)
      );

      const userSnapshot = await getDocs(userQuery);

      if (!userSnapshot.empty) {
        return userSnapshot.docs[0].data();
      }

      console.error(`${role} profile not found for UID:`, cleanUid);
      return null;
    } catch (lookupError) {
      console.error(`${role} profile lookup failed:`, lookupError);
      throw lookupError;
    }
  };

  useEffect(() => {
    let active = true;
    let unsubscribeMessages = null;

    const loadTicketDetails = async () => {
      try {
        setLoading(true);
        setError("");

        // Fetch ticket.
        const ticketRef = doc(db, "adminTickets", ticketId);
        const ticketSnapshot = await getDoc(ticketRef);

        if (!ticketSnapshot.exists()) {
          throw new Error("Ticket not found.");
        }

        const rawTicket = ticketSnapshot.data();

        // Clean IDs to avoid whitespace-related lookup problems.
        const ticketData = {
          id: ticketSnapshot.id,
          ...rawTicket,
          requesterUid: String(rawTicket.requesterUid || "").trim(),
          ownerUid: String(rawTicket.ownerUid || "").trim(),
          giftId: String(rawTicket.giftId || "").trim(),
          requestId: String(rawTicket.requestId || "").trim(),
          chatId: String(rawTicket.chatId || "").trim(),
        };

        if (!active) return;

        setTicket(ticketData);

        // Prepare document references.
        const giftRef = doc(db, "gifts", ticketData.giftId);

        const requestRef = doc(
          db,
          "requests",
          ticketData.requestId || ticketId
        );

        // Fetch profiles and remaining documents.
        const [
          buyerData,
          sellerData,
          giftSnap,
          requestSnap,
        ] = await Promise.all([
          getUserProfile(ticketData.requesterUid, "BUYER"),
          getUserProfile(ticketData.ownerUid, "SELLER"),
          getDoc(giftRef),
          getDoc(requestRef),
        ]);

        if (!active) return;

        setBuyer(buyerData);
        setSeller(sellerData);

        setGift(giftSnap.exists() ? giftSnap.data() : null);
        setRequest(requestSnap.exists() ? requestSnap.data() : null);

        // Fetch complete chat history.
        const chatId = ticketData.chatId || ticketId;

        const messagesQuery = query(
          collection(db, "chats", chatId, "messages"),
          orderBy("createdAt", "asc")
        );

        unsubscribeMessages = onSnapshot(
          messagesQuery,
          (snapshot) => {
            if (!active) return;

            const allMessages = snapshot.docs.map((item) => ({
              id: item.id,
              ...item.data(),
            }));

            // Hide only the initial exchange-accepted system message.
            const visibleMessages = allMessages.filter((message) => {
              const messageText = String(message.text || "")
                .trim()
                .replace(/\s+/g, " ");

              return !(
                message.type === "system" &&
                messageText ===
                  "Your exchange request has been accepted! You can now continue chatting here."
              );
            });

            setMessages(visibleMessages);
          },
          (messageError) => {
            console.error("Chat history error:", messageError);
          }
        );

        setLoading(false);
      } catch (err) {
        console.error("Ticket details error:", err);

        if (active) {
          setError(
            err.message || "Unable to load ticket details."
          );

          setLoading(false);
        }
      }
    };

    loadTicketDetails();

    return () => {
      active = false;

      if (unsubscribeMessages) {
        unsubscribeMessages();
      }
    };
  }, [ticketId]);

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return "Unavailable";

    return timestamp.toDate().toLocaleString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getMessageTime = (timestamp) => {
    if (!timestamp?.toDate) return "";

    return timestamp.toDate().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getSenderName = (message) => {
    if (message.type === "system") return "System";

    if (message.senderUid === ticket?.requesterUid) {
      return buyer?.fullName || "Buyer";
    }

    if (message.senderUid === ticket?.ownerUid) {
      return seller?.fullName || "Seller";
    }

    return "Unknown User";
  };

  if (loading) {
    return (
      <div className="ticket-loading">
        Loading complete ticket details...
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="ticket-error-page">
        <h2>Unable to open ticket</h2>
        <p>{error || "Ticket not found."}</p>

        <button onClick={() => navigate("/admin-console")}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="ticket-details-page">
      <header className="ticket-details-header">
        <button
          className="ticket-back-button"
          onClick={() => navigate("/admin-console")}
        >
          ← Back to Dashboard
        </button>

        <div>
          <h1>Exchange Ticket Details</h1>
          <p>ReGifty Admin Console</p>
        </div>
      </header>

      <main className="ticket-details-main">

        {/* Ticket Overview */}
        <section className="ticket-overview">
          <div>
            <span>Ticket ID</span>
            <h2>{ticket.id}</h2>
          </div>

          <div>
            <span>Exchange Status</span>
            <strong className="ticket-confirmed">
              Confirmed
            </strong>
          </div>

          <div>
            <span>Confirmation Date</span>
            <strong>{formatDate(ticket.createdAt)}</strong>
          </div>
        </section>

        {/* Gift Details */}
        <section className="ticket-detail-card">
          <h2>Gift / Product Details</h2>

          {gift ? (
            <>
              {gift.imageUrls?.length > 0 && (
                <div className="ticket-gift-images">
                  {gift.imageUrls.map((url, index) => (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      key={`${url}-${index}`}
                    >
                      <img
                        src={url}
                        alt={gift.giftName || "Gift"}
                      />
                    </a>
                  ))}
                </div>
              )}

              <div className="ticket-information-grid">
                <div>
                  <span>Gift Name</span>
                  <strong>{gift.giftName || "Unavailable"}</strong>
                </div>

                <div>
                  <span>Category</span>
                  <strong>{gift.category || "Unavailable"}</strong>
                </div>

                <div>
                  <span>Subcategory</span>
                  <strong>{gift.subcategory || "Unavailable"}</strong>
                </div>

                <div>
                  <span>Condition</span>
                  <strong>{gift.condition || "Unavailable"}</strong>
                </div>

                <div>
                  <span>Estimated Value</span>
                  <strong>
                    {gift.estimatedValue != null
                      ? `₹${gift.estimatedValue}`
                      : "Unavailable"}
                  </strong>
                </div>

                <div>
                  <span>Exchange Mode</span>
                  <strong>{gift.exchangeMode || "Unavailable"}</strong>
                </div>

                <div>
                  <span>Purchase Date</span>
                  <strong>{gift.purchaseDate || "Unavailable"}</strong>
                </div>

                <div>
                  <span>Expiry Date</span>
                  <strong>{gift.expiryDate || "Not specified"}</strong>
                </div>

                <div>
                  <span>Gift Status</span>
                  <strong>{gift.status || "Unavailable"}</strong>
                </div>
              </div>

              <div className="ticket-description">
                <span>Description</span>
                <p>
                  {gift.description || "No description provided."}
                </p>
              </div>

              <div className="ticket-description">
                <span>Preferred Exchange</span>
                <p>
                  {gift.preferredExchange || "Not specified"}
                </p>
              </div>
            </>
          ) : (
            <p className="ticket-unavailable">
              Gift information is no longer available.
            </p>
          )}
        </section>

        {/* Buyer Details */}
        <section className="ticket-detail-card">
          <h2>Buyer / Requester Details</h2>

          {buyer ? (
            <div className="ticket-information-grid">
              <div>
                <span>Full Name</span>
                <strong>{buyer.fullName || "Unavailable"}</strong>
              </div>

              <div>
                <span>Email</span>
                <strong>{buyer.email || "Unavailable"}</strong>
              </div>

              <div>
                <span>Phone Number</span>
                <strong>{buyer.phoneNumber || "Unavailable"}</strong>
              </div>

              <div>
                <span>City</span>
                <strong>{buyer.city || "Unavailable"}</strong>
              </div>

              <div>
                <span>State</span>
                <strong>{buyer.state || "Unavailable"}</strong>
              </div>

              <div>
                <span>PIN Code</span>
                <strong>{buyer.pinCode || "Unavailable"}</strong>
              </div>

              <div className="ticket-full-width">
                <span>Full Address</span>
                <strong>{buyer.fullAddress || "Unavailable"}</strong>
              </div>

              <div className="ticket-full-width">
                <span>User ID</span>
                <strong>{ticket.requesterUid}</strong>
              </div>
            </div>
          ) : (
            <p className="ticket-unavailable">
              Buyer profile is unavailable.
            </p>
          )}
        </section>

        {/* Seller Details */}
        <section className="ticket-detail-card">
          <h2>Seller / Owner Details</h2>

          {seller ? (
            <div className="ticket-information-grid">
              <div>
                <span>Full Name</span>
                <strong>{seller.fullName || "Unavailable"}</strong>
              </div>

              <div>
                <span>Email</span>
                <strong>{seller.email || "Unavailable"}</strong>
              </div>

              <div>
                <span>Phone Number</span>
                <strong>{seller.phoneNumber || "Unavailable"}</strong>
              </div>

              <div>
                <span>City</span>
                <strong>{seller.city || "Unavailable"}</strong>
              </div>

              <div>
                <span>State</span>
                <strong>{seller.state || "Unavailable"}</strong>
              </div>

              <div>
                <span>PIN Code</span>
                <strong>{seller.pinCode || "Unavailable"}</strong>
              </div>

              <div className="ticket-full-width">
                <span>Full Address</span>
                <strong>{seller.fullAddress || "Unavailable"}</strong>
              </div>

              <div className="ticket-full-width">
                <span>User ID</span>
                <strong>{ticket.ownerUid}</strong>
              </div>
            </div>
          ) : (
            <p className="ticket-unavailable">
              Seller profile is unavailable.
            </p>
          )}
        </section>

        {/* Request Information */}
        <section className="ticket-detail-card">
          <h2>Exchange Request Information</h2>

          {request ? (
            <div className="ticket-information-grid">
              <div>
                <span>Request Status</span>
                <strong>{request.status || "Unavailable"}</strong>
              </div>

              <div>
                <span>Buyer Confirmation</span>
                <strong>
                  {request.buyerConfirmed ? "Yes" : "No"}
                </strong>
              </div>

              <div>
                <span>Seller Confirmation</span>
                <strong>
                  {request.sellerConfirmed ? "Yes" : "No"}
                </strong>
              </div>

              <div>
                <span>Request ID</span>
                <strong>{ticket.requestId || ticket.id}</strong>
              </div>
            </div>
          ) : (
            <p className="ticket-unavailable">
              Request information is unavailable.
            </p>
          )}
        </section>

        {/* Chat History */}
        <section className="ticket-detail-card">
          <h2>Complete Chat History</h2>

          <p className="ticket-chat-subtitle">
            Conversation between the buyer and seller.
          </p>

          {messages.length === 0 ? (
            <p className="ticket-unavailable">
              No chat messages found.
            </p>
          ) : (
            <div className="ticket-chat-history">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={
                    message.type === "system"
                      ? "ticket-chat-message system-message"
                      : "ticket-chat-message"
                  }
                >
                  <div className="ticket-chat-message-header">
                    <strong>{getSenderName(message)}</strong>
                    <span>
                      {getMessageTime(message.createdAt)}
                    </span>
                  </div>

                  <p>
                    {message.text || "(No text content)"}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

      </main>
    </div>
  );
}

export default AdminTicketDetails;
