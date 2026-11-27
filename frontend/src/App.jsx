
import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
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

import ProtectedRoute from "./components/ProtectedRoute";

// CHECK WHETHER THE USER HAS COMPLETED THEIR LOCATION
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
  const [loading, setLoading] = useState(true);
  const [locationLoading, setLocationLoading] = useState(true);
  const [hasLocation, setHasLocation] = useState(false);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;

      if (!currentUser) {
        setUser(null);
        setHasLocation(false);
        setLocationLoading(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      setLocationLoading(true);

      try {
        // Refresh Firebase user information.
        await currentUser.reload();

        if (!active) return;

        const verifiedUser = auth.currentUser;

        // Block unverified users without signing them out here.
        // Signup.jsx will sign them out after saving their profile
        // and sending the verification email.
        if (!verifiedUser || !verifiedUser.emailVerified) {
          setUser(null);
          setHasLocation(false);
          setLocationLoading(false);
          setLoading(false);
          return;
        }

        setUser(verifiedUser);

        // Check whether the user has a ReGifty profile.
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
          setHasLocation(false);
        }

        // Fail closed if verification or profile checking fails.
        if (auth.currentUser) {
          try {
            await auth.signOut();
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
