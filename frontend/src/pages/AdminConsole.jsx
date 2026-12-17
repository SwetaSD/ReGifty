
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { useNavigate } from "react-router-dom";

import { auth, db } from "../firebase/firebase";
import "../styles/AdminConsole.css";

function AdminConsole() {
  const navigate = useNavigate();

  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    const ticketsQuery = query(
      collection(db, "adminTickets"),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(
      ticketsQuery,
      (snapshot) => {
        const ticketList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        setTickets(ticketList);
        setLoading(false);
        setError("");
      },
      (err) => {
        console.error("Admin tickets error:", err);
        setError("Unable to load tickets. Please check your admin access.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        ticket.id?.toLowerCase().includes(searchText) ||
        ticket.requestId?.toLowerCase().includes(searchText) ||
        ticket.giftId?.toLowerCase().includes(searchText) ||
        ticket.requesterUid?.toLowerCase().includes(searchText) ||
        ticket.ownerUid?.toLowerCase().includes(searchText);

      const ticketDate = ticket.createdAt?.toDate
        ? ticket.createdAt.toDate()
        : null;

      const matchesStart =
        !startDate ||
        (ticketDate &&
          ticketDate >= new Date(`${startDate}T00:00:00`));

      const matchesEnd =
        !endDate ||
        (ticketDate &&
          ticketDate <= new Date(`${endDate}T23:59:59`));

      return matchesSearch && matchesStart && matchesEnd;
    });
  }, [tickets, search, startDate, endDate]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/login", { replace: true });
    } catch (err) {
      console.error("Admin logout error:", err);
      alert("Unable to log out. Please try again.");
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return "Date unavailable";

    return timestamp.toDate().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="admin-dashboard">
      <header className="admin-header">
        <div>
          <h1>ReGifty <span>Admin</span></h1>
          <p>Exchange Management Dashboard</p>
        </div>

        <div className="admin-header-right">
          <span className="admin-email">
            {auth.currentUser?.email}
          </span>

          <button onClick={handleLogout} className="admin-logout">
            Logout
          </button>
        </div>
      </header>

      <main className="admin-main">
        <section className="admin-welcome">
          <div>
            <h2>Dashboard Overview</h2>
            <p>Monitor and manage successfully confirmed exchanges.</p>
          </div>
        </section>

        <section className="admin-stats">
          <div className="admin-stat-card">
            <span>Total Confirmed Exchanges</span>
            <strong>{tickets.length}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Tickets Today</span>
            <strong>
              {tickets.filter((ticket) => {
                if (!ticket.createdAt?.toDate) return false;

                const date = ticket.createdAt.toDate();
                const today = new Date();

                return (
                  date.getDate() === today.getDate() &&
                  date.getMonth() === today.getMonth() &&
                  date.getFullYear() === today.getFullYear()
                );
              }).length}
            </strong>
          </div>

          <div className="admin-stat-card">
            <span>Filtered Tickets</span>
            <strong>{filteredTickets.length}</strong>
          </div>
        </section>

        <section className="admin-ticket-section">
          <div className="admin-section-heading">
            <div>
              <h2>Exchange Tickets</h2>
              <p>Every ticket represents a mutually confirmed exchange.</p>
            </div>
          </div>

          <div className="admin-filters">
            <input
              type="text"
              placeholder="Search ticket, gift or user ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <div className="admin-date-filter">
              <label>
                From
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </label>

              <label>
                To
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </label>
            </div>

            <button
              className="admin-clear-filter"
              onClick={() => {
                setSearch("");
                setStartDate("");
                setEndDate("");
              }}
            >
              Clear Filters
            </button>
          </div>

          {loading ? (
            <div className="admin-message">Loading exchange tickets...</div>
          ) : error ? (
            <div className="admin-message admin-error">{error}</div>
          ) : filteredTickets.length === 0 ? (
            <div className="admin-message">
              No confirmed exchange tickets found.
            </div>
          ) : (
            <div className="admin-ticket-list">
              {filteredTickets.map((ticket) => (
                <article className="admin-ticket-card" key={ticket.id}>
                  <div className="admin-ticket-top">
                    <div>
                      <span className="admin-ticket-label">TICKET ID</span>
                      <h3>{ticket.id}</h3>
                    </div>

                    <span className="admin-status">Confirmed</span>
                  </div>

                  <div className="admin-ticket-info">
                    <div>
                      <span>Gift ID</span>
                      <strong>{ticket.giftId || "Unavailable"}</strong>
                    </div>

                    <div>
                      <span>Request ID</span>
                      <strong>{ticket.requestId || ticket.id}</strong>
                    </div>

                    <div>
                      <span>Chat ID</span>
                      <strong>{ticket.chatId || "Unavailable"}</strong>
                    </div>

                    <div>
                      <span>Confirmed On</span>
                      <strong>{formatDate(ticket.createdAt)}</strong>
                    </div>
                  </div>

                  <div className="admin-participants">
                    <div>
                      <span>Buyer / Requester UID</span>
                      <strong>{ticket.requesterUid || "Unavailable"}</strong>
                    </div>

                    <div>
                      <span>Seller / Owner UID</span>
                      <strong>{ticket.ownerUid || "Unavailable"}</strong>
                    </div>
                  </div>

                  <button
                    className="admin-view-ticket"
                    onClick={() =>
                      navigate(`/admin-console/ticket/${ticket.id}`)
                    }
                  >
                    View Complete Ticket →
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default AdminConsole;
