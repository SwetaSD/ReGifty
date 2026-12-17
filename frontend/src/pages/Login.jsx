
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../styles/Login.css";

import { auth, db } from "../firebase/firebase";

import {
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut,
} from "firebase/auth";

import { doc, getDoc } from "firebase/firestore";

import { validateEmail } from "../utils/validation";

// AUTHORIZED REGIFTY ADMIN EMAILS
const ADMIN_EMAILS = [
  "swetasumandas2@gmail.com",
  "chakrabortyshayon2003@gmail.com",
];

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!validateEmail(normalizedEmail)) {
      setMessage("Please enter a valid email address.");
      return;
    }

    if (!password) {
      setMessage("Please enter your password.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const result = await signInWithEmailAndPassword(
        auth,
        normalizedEmail,
        password
      );

      const user = result.user;

      // Refresh Firebase verification information.
      await user.reload();

      const verifiedUser = auth.currentUser;

      if (!verifiedUser || !verifiedUser.emailVerified) {
        try {
          await sendEmailVerification(verifiedUser);

          setMessage(
            "Your email is not verified yet. A new verification link has been sent. Please check your inbox."
          );
        } catch (verificationError) {
          console.error(
            "Verification email resend error:",
            verificationError
          );

          setMessage(
            "Your email is not verified. Please check your inbox for the verification link or try again later."
          );
        }

        await signOut(auth);
        return;
      }

      // Check whether the user has a ReGifty profile.
      const userRef = doc(db, "users", verifiedUser.uid);
      const userDoc = await getDoc(userRef);

      if (!userDoc.exists()) {
        await signOut(auth);
        setMessage("Account not found. Please sign up first.");
        return;
      }

      // Determine whether this account belongs to an admin.
      const loggedInEmail = verifiedUser.email
        ?.trim()
        .toLowerCase();

      const isAdmin = ADMIN_EMAILS.includes(loggedInEmail);

      setMessage("Login successful! Welcome to ReGifty.");

      // Admins go to Admin Console.
      // Regular users continue to Home.
      navigate(isAdmin ? "/admin-console" : "/home");

    } catch (error) {
      console.error("Firebase Login error:", error);

      setMessage(
        error.code === "auth/invalid-credential" ||
        error.code === "auth/user-not-found" ||
        error.code === "auth/wrong-password"
          ? "Incorrect email or password. Please try again."
          : error.code === "auth/too-many-requests"
            ? "Too many attempts. Please try again later."
            : error.code === "auth/network-request-failed"
              ? "Network error. Please check your internet connection."
              : "Unable to login. Please try again."
      );

      if (auth.currentUser) {
        await signOut(auth);
      }

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">

        <header className="auth-header">
          <Link to="/" className="brand-name">
            ReGifty
          </Link>

          <span className="brand-tagline">
            A new home for every gift <span>♧</span>
          </span>
        </header>

        <main className="auth-content">

          <section className="visual-panel">
            <img
              className="gift-image"
              src="https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=1200&q=85"
              alt="Beautifully wrapped gifts"
            />

            <div className="visual-caption">
              <h1>Give again. Receive differently.</h1>

              <p>
                Discover gifts, exchange what you don't need and find
                something you'll love.
              </p>

              <span className="decorative-gift">♧</span>
            </div>
          </section>

          <section className="form-panel">
            <div className="form-content">

              <h2>Welcome back!</h2>

              <p className="form-subtitle">
                Login to continue your journey
              </p>

              <form onSubmit={handleLogin}>

                <input
                  type="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />

                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="submit"
                  className="auth-button"
                  disabled={loading}
                >
                  {loading ? "Logging in..." : "Login"}
                </button>

              </form>

              {message && (
                <p className="auth-message">{message}</p>
              )}

              <p className="switch-auth">
                Don't have an account? <Link to="/signup">Sign Up</Link>
              </p>

              <p className="privacy-note">
                Your personal contact details will not be visible to other
                users.
              </p>

            </div>
          </section>

        </main>
      </div>
    </div>
  );
}

export default Login;
