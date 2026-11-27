
import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  getDoc,
} from "firebase/firestore";
import { db, auth } from "../firebase/firebase";
import "../styles/ExploreGifts.css";
import { useNavigate, useLocation } from "react-router-dom";

function ExploreGifts() {
  const navigate = useNavigate();
  const location = useLocation();

  const [gifts, setGifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userCity, setUserCity] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedExchangeMode, setSelectedExchangeMode] = useState("All");

  const categories = [
    "All",
    "Food & Treats",
    "Home & Living",
    "Electronics & Gadgets",
    "Lifestyle & Hobbies",
  ];

  const exchangeModes = [
    "All",
    "Swap",
    "Swap + Money",
    "Buy/Sell",
  ];

  // READ CATEGORY AND EXCHANGE MODE FROM HOME PAGE URL
  useEffect(() => {
    const params = new URLSearchParams(location.search);

    const category = params.get("category");
    const exchangeMode = params.get("exchangeMode");

    setSelectedCategory(
      categories.includes(category) ? category : "All"
    );

    setSelectedExchangeMode(
      exchangeModes.includes(exchangeMode) ? exchangeMode : "All"
    );
  }, [location.search]);

  // FETCH GIFTS FROM THE LOGGED-IN USER'S CITY ONLY
  useEffect(() => {
    const fetchGifts = async () => {
      try {
        setLoading(true);
        setError("");

        const currentUser = auth.currentUser;

        if (!currentUser) {
          throw new Error("Please log in to explore gifts.");
        }

        // FETCH THE LOGGED-IN USER'S PRIVATE PROFILE
        const userRef = doc(db, "users", currentUser.uid);
        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {
          throw new Error("Your profile could not be found.");
        }

        const profile = userSnapshot.data();
        const city = profile.city?.trim();

        if (!city) {
          throw new Error(
            "Please complete your city details in your profile before exploring gifts."
          );
        }

        setUserCity(city);

        // FETCH AVAILABLE GIFTS
        const giftsQuery = query(
          collection(db, "gifts"),
          where("status", "==", "Available")
        );

        const snapshot = await getDocs(giftsQuery);

        const giftList = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        }));

        // SHOW ONLY OTHER USERS' GIFTS FROM THE SAME CITY
        const sameCityGifts = giftList.filter((gift) => {
          const ownerCity = gift.ownerCity?.trim();

          return (
            gift.ownerUid !== currentUser.uid &&
            ownerCity &&
            ownerCity.toLowerCase() === city.toLowerCase()
          );
        });

        // FETCH EXCHANGE REQUESTS SENT BY THE LOGGED-IN USER
        const requestsQuery = query(
          collection(db, "requests"),
          where("requesterUid", "==", currentUser.uid)
        );

        const requestsSnapshot = await getDocs(requestsQuery);

        const requestStatusMap = {};

        requestsSnapshot.docs.forEach((requestDoc) => {
          const request = requestDoc.data();
          requestStatusMap[request.giftId] = request.status;
        });

        // ADD REQUEST STATUS TO EACH GIFT
        const giftsWithRequestStatus = sameCityGifts.map((gift) => ({
          ...gift,
          requestStatus: requestStatusMap[gift.id] || null,
        }));

        setGifts(giftsWithRequestStatus);
      } catch (err) {
        console.error("Error fetching gifts:", err);
        setError(err.message || "Unable to load gifts. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchGifts();
  }, []);

  // FILTER GIFTS BY SEARCH, CATEGORY AND EXCHANGE MODE
  const filteredGifts = gifts.filter((gift) => {
    const matchesSearch = gift.giftName
      ?.toLowerCase()
      .includes(searchTerm.toLowerCase());

    const matchesCategory =
      selectedCategory === "All" ||
      gift.category === selectedCategory;

    const matchesExchangeMode =
      selectedExchangeMode === "All" ||
      gift.exchangeMode === selectedExchangeMode;

    return (
      matchesSearch &&
      matchesCategory &&
      matchesExchangeMode
    );
  });

  return (
    <div className="explore-page">
      <button
        className="requests-back-button"
        onClick={() => navigate("/home")}
      >
        ← Back to Home
      </button>

      <header className="explore-header">
        <h1>Explore Gifts</h1>
        <p>
          Discover gifts available in your city.
          {userCity && ` Showing listings from ${userCity}.`}
        </p>
      </header>

      <div className="explore-controls">
        <input
          type="text"
          placeholder="Search gifts..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
        >
          {categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>

        <select
          value={selectedExchangeMode}
          onChange={(e) => setSelectedExchangeMode(e.target.value)}
        >
          {exchangeModes.map((mode) => (
            <option key={mode} value={mode}>
              {mode === "All" ? "All Exchange Modes" : mode}
            </option>
          ))}
        </select>
      </div>

      {!loading && !error && (
        <p className="explore-message">
          Showing {filteredGifts.length} gifts
          {selectedCategory !== "All" && ` in ${selectedCategory}`}
          {selectedExchangeMode !== "All" && ` for ${selectedExchangeMode}`}
        </p>
      )}

      {loading && (
        <p className="explore-message">Loading gifts...</p>
      )}

      {error && (
        <p className="explore-error">{error}</p>
      )}

      {!loading && !error && filteredGifts.length === 0 && (
        <p className="explore-message">
          No gifts found in your city.
          Try another search or filter.
        </p>
      )}

      <div className="gift-grid">
        {filteredGifts.map((gift) => (
          <div
            className="gift-card"
            key={gift.id}
            onClick={() => navigate(`/gift/${gift.id}`)}
          >
            <img
              src={gift.imageUrls?.[0]}
              alt={gift.giftName}
            />

            <div className="gift-card-content">
              <h3>{gift.giftName}</h3>

              <p>{gift.category}</p>

              {gift.subcategory && (
                <p>{gift.subcategory}</p>
              )}

              <p className="gift-value">
                Estimated Value: ₹{gift.estimatedValue}
              </p>

              <p className="gift-exchange-mode">
                Exchange Mode: {gift.exchangeMode}
              </p>

              <div className="gift-status-container">
                <span className="gift-status">
                  {gift.status}
                </span>

                {gift.requestStatus && (
                  <span
                    className={`gift-request-status status-${gift.requestStatus.toLowerCase()}`}
                  >
                    {gift.requestStatus}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default ExploreGifts;
