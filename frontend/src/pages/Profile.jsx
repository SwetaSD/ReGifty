
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import {
  doc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { auth, db } from "../firebase/firebase";
import "../styles/Profile.css";

const citiesByState = {
  "Andhra Pradesh": ["Amaravati", "Visakhapatnam", "Vijayawada", "Guntur", "Tirupati", "Nellore", "Kurnool"],
  "Arunachal Pradesh": ["Itanagar", "Naharlagun", "Pasighat", "Tawang"],
  Assam: ["Dispur", "Guwahati", "Dibrugarh", "Silchar", "Jorhat", "Tezpur"],
  Bihar: ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Darbhanga", "Purnia"],
  Chhattisgarh: ["Raipur", "Bilaspur", "Durg", "Bhilai", "Korba"],
  Goa: ["Panaji", "Margao", "Vasco da Gama", "Mapusa"],
  Gujarat: ["Gandhinagar", "Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Jamnagar"],
  Haryana: ["Chandigarh", "Gurugram", "Faridabad", "Panipat", "Hisar", "Rohtak"],
  "Himachal Pradesh": ["Shimla", "Dharamshala", "Manali", "Solan", "Mandi"],
  Jharkhand: ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro", "Hazaribagh", "Deoghar"],
  Karnataka: ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Belagavi", "Shivamogga"],
  Kerala: ["Thiruvananthapuram", "Kochi", "Kozhikode", "Thrissur", "Kollam", "Kannur"],
  "Madhya Pradesh": ["Bhopal", "Indore", "Gwalior", "Jabalpur", "Ujjain", "Sagar"],
  Maharashtra: ["Mumbai", "Pune", "Nagpur", "Nashik", "Thane", "Chhatrapati Sambhajinagar", "Kolhapur"],
  Manipur: ["Imphal", "Thoubal", "Churachandpur"],
  Meghalaya: ["Shillong", "Tura", "Jowai"],
  Mizoram: ["Aizawl", "Lunglei", "Champhai"],
  Nagaland: ["Kohima", "Dimapur", "Mokokchung"],
  Odisha: ["Bhubaneswar", "Cuttack", "Rourkela", "Sambalpur", "Puri", "Berhampur", "Balasore"],
  Punjab: ["Chandigarh", "Amritsar", "Ludhiana", "Jalandhar", "Patiala", "Bathinda"],
  Rajasthan: ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner", "Alwar"],
  Sikkim: ["Gangtok", "Namchi", "Gyalshing"],
  "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tirunelveli", "Vellore"],
  Telangana: ["Hyderabad", "Warangal", "Karimnagar", "Nizamabad", "Khammam"],
  Tripura: ["Agartala", "Udaipur", "Dharmanagar"],
  "Uttar Pradesh": ["Lucknow", "Noida", "Ghaziabad", "Kanpur", "Agra", "Varanasi", "Prayagraj", "Meerut", "Gorakhpur"],
  Uttarakhand: ["Dehradun", "Haridwar", "Rishikesh", "Roorkee", "Haldwani"],
  "West Bengal": ["Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri", "Kharagpur"],
  "Andaman and Nicobar Islands": ["Port Blair", "Diglipur"],
  Chandigarh: ["Chandigarh"],
  "Dadra and Nagar Haveli and Daman and Diu": ["Daman", "Diu", "Silvassa"],
  Delhi: ["New Delhi", "Delhi"],
  "Jammu and Kashmir": ["Srinagar", "Jammu", "Anantnag", "Baramulla"],
  Ladakh: ["Leh", "Kargil"],
  Lakshadweep: ["Kavaratti", "Agatti"],
  Puducherry: ["Puducherry", "Karaikal", "Mahe", "Yanam"],
};

const states = Object.keys(citiesByState).sort();

const emptyAddress = {
  houseNumber: "",
  building: "",
  streetArea: "",
  landmark: "",
  state: "",
  city: "",
  pinCode: "",
};

function Profile() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [myGiftsCount, setMyGiftsCount] = useState(0);
  const [address, setAddress] = useState(emptyAddress);
  const [loading, setLoading] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [addressMessage, setAddressMessage] = useState("");
  const [addressMessageType, setAddressMessageType] = useState("");
  const [error, setError] = useState("");

  const hasSavedAddress = Boolean(
    profile?.addressComplete && profile?.fullAddress
  );

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const currentUser = auth.currentUser;

        if (!currentUser) {
          navigate("/login");
          return;
        }

        const userRef = doc(db, "users", currentUser.uid);
        const userDoc = await getDoc(userRef);

        if (userDoc.exists()) {
          const userData = userDoc.data();

          setProfile(userData);

          setAddress({
            houseNumber: userData.houseNumber || "",
            building: userData.building || "",
            streetArea: userData.streetArea || "",
            landmark: userData.landmark || "",
            state: userData.state || "",
            city: userData.city || "",
            pinCode: userData.pinCode || "",
          });

          // Users without an address must complete it first.
          setIsEditingAddress(
            !(userData.addressComplete && userData.fullAddress)
          );
        } else {
          setError("Profile information could not be found.");
          return;
        }

        const giftsQuery = query(
          collection(db, "gifts"),
          where("ownerUid", "==", currentUser.uid)
        );

        const giftsSnapshot = await getDocs(giftsQuery);
        setMyGiftsCount(giftsSnapshot.size);
      } catch (error) {
        console.error("Error fetching profile:", error);
        setError("Unable to load your profile. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [navigate]);

  const getInitials = (fullName) => {
    if (!fullName || typeof fullName !== "string") return "U";

    const nameParts = fullName.trim().split(/\s+/).filter(Boolean);

    if (nameParts.length === 0) return "U";

    if (nameParts.length === 1) {
      return nameParts[0].substring(0, 2).toUpperCase();
    }

    return (
      nameParts[0][0] + nameParts[nameParts.length - 1][0]
    ).toUpperCase();
  };

  const maskPhoneNumber = (phoneNumber) => {
    if (!phoneNumber) return "Not available";

    const digits = phoneNumber.replace(/\D/g, "");
    const lastFourDigits = digits.slice(-4);

    return `••••••${lastFourDigits}`;
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return "Not available";

    const date = timestamp.toDate
      ? timestamp.toDate()
      : new Date(timestamp);

    if (Number.isNaN(date.getTime())) return "Not available";

    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  const handleAddressChange = (field, value) => {
    setAddress((previousAddress) => ({
      ...previousAddress,
      [field]: value,
      ...(field === "state" ? { city: "" } : {}),
    }));

    setAddressMessage("");
    setAddressMessageType("");
  };

  const handleEditAddress = () => {
    setAddress({
      houseNumber: profile.houseNumber || "",
      building: profile.building || "",
      streetArea: profile.streetArea || "",
      landmark: profile.landmark || "",
      state: profile.state || "",
      city: profile.city || "",
      pinCode: profile.pinCode || "",
    });

    setIsEditingAddress(true);
    setAddressMessage("");
    setAddressMessageType("");
  };

  const handleCancelAddressEdit = () => {
    setAddress({
      houseNumber: profile.houseNumber || "",
      building: profile.building || "",
      streetArea: profile.streetArea || "",
      landmark: profile.landmark || "",
      state: profile.state || "",
      city: profile.city || "",
      pinCode: profile.pinCode || "",
    });

    setIsEditingAddress(false);
    setAddressMessage("");
    setAddressMessageType("");
  };

  const handleSaveAddress = async (event) => {
    event.preventDefault();

    const requiredFields = [
      ["houseNumber", "House / Flat Number"],
      ["building", "Building / Apartment"],
      ["streetArea", "Street / Area"],
      ["state", "State"],
      ["city", "City"],
      ["pinCode", "PIN Code"],
    ];

    for (const [field, label] of requiredFields) {
      if (!address[field].trim()) {
        setAddressMessage(`Please enter/select ${label}.`);
        setAddressMessageType("error");
        return;
      }
    }

    if (!/^\d{6}$/.test(address.pinCode)) {
      setAddressMessage("Please enter a valid 6-digit PIN code.");
      setAddressMessageType("error");
      return;
    }

    try {
      setSavingAddress(true);
      setAddressMessage("");

      const currentUser = auth.currentUser;

      if (!currentUser) {
        navigate("/login");
        return;
      }

      const wasAlreadySaved = hasSavedAddress;

      const fullAddress = [
        address.houseNumber.trim(),
        address.building.trim(),
        address.streetArea.trim(),
        address.landmark.trim(),
        address.city,
        address.state,
        address.pinCode,
      ]
        .filter(Boolean)
        .join(", ");

      const addressData = {
        houseNumber: address.houseNumber.trim(),
        building: address.building.trim(),
        streetArea: address.streetArea.trim(),
        landmark: address.landmark.trim(),
        state: address.state,
        city: address.city,
        pinCode: address.pinCode,
        fullAddress,
        addressComplete: true,
      };

      const userRef = doc(db, "users", currentUser.uid);

      await updateDoc(userRef, addressData);

      setProfile((previousProfile) => ({
        ...previousProfile,
        ...addressData,
      }));

      setAddress(addressData);
      setIsEditingAddress(false);
      setAddressMessage(
        wasAlreadySaved
          ? "Your address has been updated successfully!"
          : "Your address has been saved successfully!"
      );
      setAddressMessageType("success");

      // First-time address completion redirects to Home.
      // Editing an existing address keeps the user on Profile.
      if (!wasAlreadySaved) {
        window.location.assign("/home");
      }
    } catch (error) {
      console.error("Error saving address:", error);
      setAddressMessage("Unable to save your address. Please try again.");
      setAddressMessageType("error");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/login");
    } catch (error) {
      console.error("Logout error:", error);
      setError("Unable to log out. Please try again.");
    }
  };

  const handleViewMyGifts = () => {
    navigate("/my-gifts");
  };

  if (loading) {
    return (
      <div className="profile-message">
        Loading your profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="profile-message">
        <p>{error || "Profile information is unavailable."}</p>
        <button onClick={() => navigate("/home")}>
          Back to Home
        </button>
      </div>
    );
  }

  const availableCities = address.state
    ? citiesByState[address.state] || []
    : [];

  return (
    <div className="profile-page">
      <header className="profile-navbar">
        <button
          className="profile-logo"
          onClick={() => navigate("/home")}
        >
          ReGifty
        </button>

        <button
          className="profile-home-button"
          onClick={() => navigate("/home")}
        >
          Back to Home
        </button>
      </header>

      <main className="profile-container">
        <div className="profile-heading">
          <span className="profile-label">YOUR ACCOUNT</span>
          <h1>My <span>Profile.</span></h1>
          <p>View your ReGifty account information.</p>
        </div>

        <section className="profile-card">
          <div className="profile-avatar">
            {getInitials(profile.fullName)}
          </div>

          <h2>{profile.fullName || "ReGifty User"}</h2>

          <p className="profile-subtitle">
            ReGifty Member
          </p>

          <div className="profile-details">
            <div className="profile-detail">
              <span>Full Name</span>
              <p>{profile.fullName || "Not available"}</p>
            </div>

            <div className="profile-detail">
              <span>Email Address</span>
              <p>{profile.email || "Not available"}</p>
            </div>

            <div className="profile-detail">
              <span>Phone Number</span>
              <p>{maskPhoneNumber(profile.phoneNumber)}</p>
            </div>

            <div className="profile-detail">
              <span>Account Created</span>
              <p>{formatDate(profile.createdAt)}</p>
            </div>

            <div className="profile-detail">
              <span>My Gifts</span>

              <div className="profile-gifts-row">
                <p>
                  {myGiftsCount}{" "}
                  {myGiftsCount === 1
                    ? "Gift Listed"
                    : "Gifts Listed"}
                </p>

                <button
                  type="button"
                  className="profile-gifts-link"
                  onClick={handleViewMyGifts}
                >
                  View My Gifts →
                </button>
              </div>
            </div>
          </div>

          {/* PRIVATE ADDRESS SECTION */}
          <section className="profile-location-section">
            <h3>Your Location</h3>

            <p>
              Your residential address is private and visible only to you.
            </p>

            {/* READ-ONLY SAVED ADDRESS */}
            {hasSavedAddress && !isEditingAddress && (
              <div className="profile-saved-address">
                <div className="profile-detail">
                  <span>Saved Residential Address</span>
                  <p>{profile.fullAddress}</p>
                </div>

                <button
                  type="button"
                  className="profile-save-address-button"
                  onClick={handleEditAddress}
                >
                  Edit Address
                </button>
              </div>
            )}

            {/* EDIT / FIRST-TIME ADDRESS FORM */}
            {isEditingAddress && (
              <form
                onSubmit={handleSaveAddress}
              >
                <p>
                  All fields marked with{" "}
                  <span className="required-star">*</span> are mandatory.
                </p>

                <div className="profile-address-grid">
                  <div className="profile-address-field">
                    <label htmlFor="houseNumber">
                      House / Flat Number{" "}
                      <span className="required-star">*</span>
                    </label>
                    <input
                      id="houseNumber"
                      type="text"
                      value={address.houseNumber}
                      onChange={(e) =>
                        handleAddressChange("houseNumber", e.target.value)
                      }
                      placeholder="e.g. Flat 204, House No. 12"
                      required
                    />
                  </div>

                  <div className="profile-address-field">
                    <label htmlFor="building">
                      Building / Apartment{" "}
                      <span className="required-star">*</span>
                    </label>
                    <input
                      id="building"
                      type="text"
                      value={address.building}
                      onChange={(e) =>
                        handleAddressChange("building", e.target.value)
                      }
                      placeholder="Building or apartment name"
                      required
                    />
                  </div>

                  <div className="profile-address-field profile-address-full">
                    <label htmlFor="streetArea">
                      Street / Area / Locality{" "}
                      <span className="required-star">*</span>
                    </label>
                    <input
                      id="streetArea"
                      type="text"
                      value={address.streetArea}
                      onChange={(e) =>
                        handleAddressChange("streetArea", e.target.value)
                      }
                      placeholder="Enter street, area or locality"
                      required
                    />
                  </div>

                  <div className="profile-address-field profile-address-full">
                    <label htmlFor="landmark">
                      Nearby Landmark{" "}
                      <span className="optional-label">(Optional)</span>
                    </label>
                    <input
                      id="landmark"
                      type="text"
                      value={address.landmark}
                      onChange={(e) =>
                        handleAddressChange("landmark", e.target.value)
                      }
                      placeholder="e.g. Near school, hospital or shopping mall"
                    />
                  </div>

                  <div className="profile-address-field">
                    <label htmlFor="state">
                      State <span className="required-star">*</span>
                    </label>
                    <select
                      id="state"
                      value={address.state}
                      onChange={(e) =>
                        handleAddressChange("state", e.target.value)
                      }
                      required
                    >
                      <option value="">Select State</option>
                      {states.map((state) => (
                        <option key={state} value={state}>
                          {state}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="profile-address-field">
                    <label htmlFor="city">
                      City <span className="required-star">*</span>
                    </label>
                    <select
                      id="city"
                      value={address.city}
                      onChange={(e) =>
                        handleAddressChange("city", e.target.value)
                      }
                      disabled={!address.state}
                      required
                    >
                      <option value="">
                        {address.state
                          ? "Select City"
                          : "Select State First"}
                      </option>

                      {availableCities.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="profile-address-field">
                    <label htmlFor="pinCode">
                      PIN Code <span className="required-star">*</span>
                    </label>
                    <input
                      id="pinCode"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={address.pinCode}
                      onChange={(e) =>
                        handleAddressChange(
                          "pinCode",
                          e.target.value.replace(/\D/g, "").slice(0, 6)
                        )
                      }
                      placeholder="6-digit PIN code"
                      required
                    />
                  </div>
                </div>

                {addressMessage && (
                  <p
                    className={`profile-address-message ${addressMessageType}`}
                    role="status"
                  >
                    {addressMessage}
                  </p>
                )}

                <div className="profile-address-actions">
                  <button
                    type="submit"
                    className="profile-save-address-button"
                    disabled={savingAddress}
                  >
                    {savingAddress
                      ? "Saving Address..."
                      : hasSavedAddress
                        ? "Save Changes"
                        : "Save Location"}
                  </button>

                  {hasSavedAddress && (
                    <button
                      type="button"
                      className="profile-cancel-address-button"
                      onClick={handleCancelAddressEdit}
                      disabled={savingAddress}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            )}

            {!isEditingAddress && addressMessage && (
              <p
                className={`profile-address-message ${addressMessageType}`}
                role="status"
              >
                {addressMessage}
              </p>
            )}
          </section>

          <p className="profile-readonly-note">
            Your account information is read-only. You can update your
            residential address using the Edit Address button.
          </p>

          <button
            className="profile-logout-button"
            onClick={handleLogout}
          >
            Logout
          </button>
        </section>
      </main>
    </div>
  );
}

export default Profile;
