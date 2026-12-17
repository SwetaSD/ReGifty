
import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

import AddGift from "./pages/AddGift";
import ExploreGifts from "./pages/ExploreGifts";
import GiftDetails from "./pages/GiftDetails";
import IncomingRequests from "./pages/IncomingRequests";

import { auth, db } from "./firebase/firebase";

import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Profile from "./pages/Profile";
import MyGifts from "./pages/MyGifts";
import EditGift from "./pages/EditGift";

import Chats from "./pages/Chats";
import ChatWindow from "./pages/ChatWindow";

import AdminConsole from "./pages/AdminConsole";
import AdminTicketDetails from "./pages/AdminTicketDetails";

import ProtectedRoute from "./components/ProtectedRoute";

const ADMIN_EMAILS = [
  "swetasumandas2@gmail.com",
  "chakrabortyshayon2003@gmail.com",
];

function LocationGate({ children, locationLoading, hasLocation }) {
  if (locationLoading) {
    return <div>Checking your profile...</div>;
  }

  if (!hasLocation) {
    return <Navigate to="/profile" replace />;
  }

  return children;
}

function App() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [loading, setLoading] = useState(true);
  const [locationLoading, setLocationLoading] = useState(true);
  const [hasLocation, setHasLocation] = useState(false);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;

      if (!currentUser) {
        setUser(null);
        setIsAdmin(false);
        setHasLocation(false);
        setLocationLoading(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      setLocationLoading(true);

      try {
        await currentUser.reload();

        if (!active) return;

        const verifiedUser = auth.currentUser;

        if (!verifiedUser || !verifiedUser.emailVerified) {
          setUser(null);
          setIsAdmin(false);
          setHasLocation(false);
          setLocationLoading(false);
          setLoading(false);
          return;
        }

        const loggedInEmail = verifiedUser.email?.trim().toLowerCase();
        const adminStatus = ADMIN_EMAILS.includes(loggedInEmail);

        setUser(verifiedUser);
        setIsAdmin(adminStatus);

        if (adminStatus) {
          setHasLocation(true);
          return;
        }

        const userRef = doc(db, "users", verifiedUser.uid);
        const userDoc = await getDoc(userRef);

        if (!active) return;

        if (userDoc.exists()) {
          const userData = userDoc.data();

          setHasLocation(
            typeof userData.fullAddress === "string" &&
            userData.fullAddress.trim().length > 0
          );
        } else {
          setHasLocation(false);
        }

      } catch (error) {
        console.error("Error checking authentication/profile:", error);

        if (active) {
          setUser(null);
          setIsAdmin(false);
          setHasLocation(false);
        }

        if (auth.currentUser) {
          try {
            await signOut(auth);
          } catch (signOutError) {
            console.error("Sign out error:", signOutError);
          }
        }

      } finally {
        if (active) {
          setLocationLoading(false);
          setLoading(false);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <Routes>
      <Route path="/" element={<Signup />} />

      <Route path="/signup" element={<Signup />} />

      <Route path="/login" element={<Login />} />

      {/* ADMIN DASHBOARD */}
      <Route
        path="/admin-console"
        element={
          <ProtectedRoute user={user} loading={loading}>
            {isAdmin ? (
              <AdminConsole />
            ) : (
              <Navigate to="/home" replace />
            )}
          </ProtectedRoute>
        }
      />

      {/* ADMIN TICKET DETAILS */}
      <Route
        path="/admin-console/ticket/:ticketId"
        element={
          <ProtectedRoute user={user} loading={loading}>
            {isAdmin ? (
              <AdminTicketDetails />
            ) : (
              <Navigate to="/home" replace />
            )}
          </ProtectedRoute>
        }
      />

      <Route
        path="/home"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <LocationGate
              locationLoading={locationLoading}
              hasLocation={hasLocation}
            >
              <Home />
            </LocationGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <Profile />
          </ProtectedRoute>
        }
      />

      <Route
        path="/add-gift"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <LocationGate
              locationLoading={locationLoading}
              hasLocation={hasLocation}
            >
              <AddGift />
            </LocationGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/explore"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <LocationGate
              locationLoading={locationLoading}
              hasLocation={hasLocation}
            >
              <ExploreGifts />
            </LocationGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/gift/:giftId"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <LocationGate
              locationLoading={locationLoading}
              hasLocation={hasLocation}
            >
              <GiftDetails />
            </LocationGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/my-gifts"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <LocationGate
              locationLoading={locationLoading}
              hasLocation={hasLocation}
            >
              <MyGifts />
            </LocationGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/edit-gift/:giftId"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <LocationGate
              locationLoading={locationLoading}
              hasLocation={hasLocation}
            >
              <EditGift />
            </LocationGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/incoming-requests"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <LocationGate
              locationLoading={locationLoading}
              hasLocation={hasLocation}
            >
              <IncomingRequests />
            </LocationGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/chats"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <LocationGate
              locationLoading={locationLoading}
              hasLocation={hasLocation}
            >
              <Chats />
            </LocationGate>
          </ProtectedRoute>
        }
      />

      <Route
        path="/chat/:chatId"
        element={
          <ProtectedRoute user={user} loading={loading}>
            <LocationGate
              locationLoading={locationLoading}
              hasLocation={hasLocation}
            >
              <ChatWindow />
            </LocationGate>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default App;
