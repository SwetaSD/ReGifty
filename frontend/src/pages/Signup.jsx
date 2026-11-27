
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../styles/Signup.css";

import { auth, db } from "../firebase/firebase";

import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut,
  deleteUser,
  updateProfile,
} from "firebase/auth";

import {
  doc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import {
  validateName,
  validateEmail,
  validatePhone,
} from "../utils/validation";

function Signup() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [signupComplete, setSignupComplete] = useState(false);

  const handleSignup = async (e) => {
    e.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();
    const formattedPhone = `+91${phone}`;

    if (!validateName(fullName)) {
      setMessage("Please enter a valid full name.");
      return;
    }

    if (!validateEmail(normalizedEmail)) {
      setMessage("Please enter a valid email address.");
      return;
    }

    if (!validatePhone(phone)) {
      setMessage("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (password.length < 8) {
      setMessage("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);
    setMessage("");

    let createdUser = null;
    let profileSaved = false;

    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        normalizedEmail,
        password
      );

      const user = credential.user;
      createdUser = user;

      await updateProfile(user, {
        displayName: fullName.trim(),
      });

      await user.getIdToken(true);

      console.log("Firebase ID token refreshed successfully.");
      console.log("Signup Auth Check:", {
        createdUserUid: user.uid,
        currentAuthUid: auth.currentUser?.uid,
        isSameUser: auth.currentUser?.uid === user.uid,
        displayName: user.displayName,
        projectId: db.app.options.projectId,
      });

      const userRef = doc(db, "users", user.uid);

      const emailId = encodeURIComponent(normalizedEmail);
      const emailRef = doc(db, "emailIndex", emailId);

      const phoneId = encodeURIComponent(formattedPhone);
      const phoneRef = doc(db, "phoneIndex", phoneId);

      await runTransaction(db, async (transaction) => {
        const userDoc = await transaction.get(userRef);
        const emailDoc = await transaction.get(emailRef);
        const phoneDoc = await transaction.get(phoneRef);

        if (userDoc.exists()) {
          throw new Error("PROFILE_ALREADY_EXISTS");
        }

        if (emailDoc.exists()) {
          throw new Error("EMAIL_ALREADY_REGISTERED");
        }

        if (phoneDoc.exists()) {
          throw new Error("PHONE_ALREADY_REGISTERED");
        }

        transaction.set(emailRef, {
          uid: user.uid,
        });

        transaction.set(phoneRef, {
          uid: user.uid,
        });

        transaction.set(userRef, {
          fullName: fullName.trim(),
          email: normalizedEmail,
          phoneNumber: formattedPhone,
          firebaseUid: user.uid,
          emailVerified: false,
          createdAt: serverTimestamp(),
        });
      });

      profileSaved = true;

      await sendEmailVerification(user);
      await signOut(auth);

      setSignupComplete(true);
      setMessage(
        "Verification email sent successfully! Please check your inbox and verify your email before logging in."
      );

    } catch (error) {
      console.error("Signup error:", error.code, error.message);

      if (createdUser && !profileSaved) {
        try {
          await deleteUser(createdUser);
        } catch (deleteError) {
          console.error("Account rollback error:", deleteError);
        }
      }

      if (createdUser && profileSaved) {
        try {
          await signOut(auth);
        } catch (signOutError) {
          console.error("Sign out error:", signOutError);
        }
      }

      if (error.message === "EMAIL_ALREADY_REGISTERED") {
        setMessage(
          "This email is already registered or reserved. Please use another email or login."
        );
      } else if (error.message === "PHONE_ALREADY_REGISTERED") {
        setMessage(
          "This phone number is already registered. Please login."
        );
      } else if (error.code === "auth/email-already-in-use") {
        setMessage(
          "This email is already registered. Please login."
        );
      } else if (error.code === "auth/invalid-email") {
        setMessage("Please enter a valid email address.");
      } else if (error.code === "auth/weak-password") {
        setMessage("Please choose a stronger password.");
      } else if (error.code === "auth/too-many-requests") {
        setMessage("Too many attempts. Please try again later.");
      } else if (createdUser && profileSaved) {
        setMessage(
          "Your account was created, but the verification email could not be sent. Please try again later."
        );
      } else {
        setMessage("Signup failed. Please try again.");
      }

    } finally {
      setLoading(false);
    }
  };

  const EyeIcon = ({ visible }) => (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {visible ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 002.8 2.8" />
          <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.1-2.2 3.1" />
          <path d="M6.2 6.2C3.8 7.7 2.5 10 2.5 12c1 2.5 4.5 7 9.5 7 1.2 0 2.3-.3 3.3-.7" />
        </>
      ) : (
        <>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );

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

              <h2>
                {signupComplete ? "Verify your email" : "Create account"}
              </h2>

              <p className="form-subtitle">
                {signupComplete
                  ? "One last step to join ReGifty"
                  : "Join the ReGifty community"}
              </p>

              {!signupComplete ? (
                <form onSubmit={handleSignup}>

                  <input
                    type="text"
                    placeholder="Enter your Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />

                  <input
                    type="email"
                    placeholder="Enter your Email Address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />

                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder="Enter 10-digit Phone Number"
                    maxLength={10}
                    value={phone}
                    onChange={(e) =>
                      setPhone(
                        e.target.value.replace(/\D/g, "").slice(0, 10)
                      )
                    }
                    required
                  />

                  <div className="password-input-wrapper">
                    <input
                      className="password-input"
                      type={showPassword ? "text" : "password"}
                      placeholder="Create Password (minimum 8 characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={8}
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      title={showPassword ? "Hide password" : "Show password"}
                    >
                      <EyeIcon visible={showPassword} />
                    </button>
                  </div>

                  <div className="password-input-wrapper">
                    <input
                      className="password-input"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm Password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={8}
                      required
                    />

                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      title={
                        showConfirmPassword
                          ? "Hide password"
                          : "Show password"
                      }
                    >
                      <EyeIcon visible={showConfirmPassword} />
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="auth-button"
                    disabled={loading}
                  >
                    {loading ? "Creating account..." : "Create Account"}
                  </button>

                </form>
              ) : (
                <div className="verification-message">

                  <p>
                    <strong>Check your email inbox.</strong>
                  </p>

                  <p>
                    We have sent a verification link to:
                  </p>

                  <p>
                    <strong>{email.trim().toLowerCase()}</strong>
                  </p>

                  <p>
                    Open the email and click the verification link.
                    Once verified, you can log in to ReGifty.
                  </p>

                  <button
                    type="button"
                    className="auth-button"
                    onClick={() => navigate("/login")}
                  >
                    Go to Login
                  </button>

                </div>
              )}

              {message && (
                <p className="auth-message">{message}</p>
              )}

              {!signupComplete && (
                <p className="switch-auth">
                  Already a member? <Link to="/login">Login</Link>
                </p>
              )}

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

export default Signup;
