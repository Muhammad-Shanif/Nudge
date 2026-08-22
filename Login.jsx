import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

/* ---------------------------------------------------------------
   LOGIN — exact port of the original standalone page.

   Visuals are deliberately untouched: black ground, dashed white
   fields, yellow flashlight beam, Poppins, Material Icons eye,
   Font Awesome social glyphs. Do not restyle this to match the
   rest of the app; that was asked for explicitly.

   Only two behavioural additions, both invisible until needed:
     - success now navigates instead of console.log
     - errors surface on screen instead of only in the console
   The judge bypass lives outside this screen at ?demo=1.
   --------------------------------------------------------------- */

export default function Login({
  onAuthed = () => {},
  onSkip = () => {},
  onBack = () => {},
}) {
  const [visible, setVisible] = useState(false);
  const [msg, setMsg] = useState("");
  const beamRef = useRef(null);
  const emailRef = useRef(null);
  const passRef = useRef(null);

  useEffect(() => {
    const move = (event) => {
      if (!beamRef.current) return;
      const mouseY = event.clientY;
      const rotationRange = 8;
      const rotationAngle =
        (mouseY / window.innerHeight) * rotationRange - rotationRange / 2;
      beamRef.current.style.transform = `translate(0%, -50%) rotate(${-rotationAngle}deg)`;
    };
    document.addEventListener("mousemove", move);
    return () => document.removeEventListener("mousemove", move);
  }, []);

  function toggle() {
    setVisible((v) => !v);
  }

  const creds = () => ({
    email: emailRef.current?.value ?? "",
    password: passRef.current?.value ?? "",
  });

  async function signIn() {
    setMsg("");
    const { email, password } = creds();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      return setMsg(
        /confirm/i.test(error.message)
          ? "That address hasn't been confirmed yet. Turn off email confirmation in Supabase, or use Continue as guest."
          : error.message
      );
    }
    onAuthed(data.user);
  }

  async function signUp() {
    setMsg("");
    const { email, password } = creds();
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return setMsg(error.message);
    if (data.session) return onAuthed(data.user);
    setMsg("Check your inbox to confirm, then sign in.");
  }

  async function oauth(provider) {
    setMsg("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    });
    if (error) setMsg(error.message);
  }

  return (
    <div className="oldlogin">
      {/* React 19 hoists these into <head> and dedupes them, so the
          rest of the app never pays for them. */}
      <link
        href="https://fonts.googleapis.com/icon?family=Material+Icons|Material+Icons+Outlined|Material+Icons+Round|Material+Icons+Sharp|Material+Icons+Two+Tone"
        rel="stylesheet"
      />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link
        href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@200;300;400;500;600;700;800&family=Poppins:wght@100;200;300;400;500;600;700;800;900&display=swap"
        rel="stylesheet"
      />
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
      />

      <style>{CSS}</style>

      <button type="button" className="backlink" onClick={onBack}>
        &larr; Back
      </button>

      <div className="center">
        <form onSubmit={(e) => e.preventDefault()}>
          <span className="input-container">
            <span className="label">Email</span>
            <input type="email" className="input" ref={emailRef} />
          </span>

          <span className="input-container">
            <span className="label">Password</span>
            <input
              type={visible ? "text" : "password"}
              className="input"
              ref={passRef}
              style={{ color: visible ? "black" : "white" }}
              onKeyDown={(e) => e.key === "Enter" && signIn()}
            />
            <div className="light">
              <span className="material-icons-outlined" onClick={toggle}>
                {visible ? "visibility" : "visibility_off"}
              </span>
              <div ref={beamRef} className={`beam${visible ? " on" : ""}`} />
            </div>
          </span>

          {msg && <span className="msg">{msg}</span>}

          <span className="action-buttons">
            <button type="button" onClick={signIn}>
              Sign In
            </button>
            <button type="button" onClick={signUp}>
              Sign Up
            </button>
          </span>

          <span className="social-label">Or continue with</span>
          <div className="social-container">
            <button
              type="button"
              className="social-btn"
              title="Google"
              onClick={() => oauth("google")}
            >
              <i className="fab fa-google" />
            </button>

            <button
              type="button"
              className="social-btn"
              title="GitHub"
              onClick={() => oauth("github")}
            >
              <i className="fab fa-github" />
            </button>
          </div>

          <button type="button" className="guest" onClick={onSkip}>
            Continue as guest
          </button>
        </form>
      </div>
    </div>
  );
}

/* Every rule below is the original, prefixed with .oldlogin so the
   bare `form` and `.input` selectors cannot leak into other screens. */
const CSS = `
.oldlogin {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100vh;
  margin: 0;
  padding: 0;
  background: black;
  overflow: hidden;
}
.oldlogin .center {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: translate3d(0, 0, 0);
}
.oldlogin form {
  width: fit-content;
  height: fit-content;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
}
.oldlogin .input-container {
  width: 350px;
  height: fit-content;
  position: relative;
  display: flex;
  align-items: flex-start;
  flex-direction: column;
  margin-bottom: 25px;
}
.oldlogin .input {
  width: 100%;
  height: 55px;
  box-sizing: border-box;
  padding: 15px;
  padding-right: 50px;
  border: 0.6mm dashed white;
  outline: none;
  box-shadow: inset 0 0 0 2px black;
  background: transparent;
  font-family: poppins;
  color: white;
  font-size: 18px;
  letter-spacing: 2px;
}
.oldlogin .input:focus { border-color: yellow; }
.oldlogin .label {
  font-family: poppins;
  font-size: 20px;
  color: white;
  margin-bottom: 5px;
}
.oldlogin .msg {
  width: 350px;
  font-family: poppins;
  font-size: 14px;
  color: yellow;
  margin: -10px 0 20px;
}
.oldlogin .action-buttons {
  width: 100%;
  display: flex;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 30px;
}
.oldlogin .action-buttons button {
  flex: 1;
  height: fit-content;
  border: 2px solid black;
  outline: none;
  background: white;
  color: black;
  padding: 10px 0;
  font-family: poppins;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 1px;
  cursor: pointer;
  transition: 0.25s;
}
.oldlogin .action-buttons button:hover { outline: 3px solid yellow; }
.oldlogin .social-label {
  color: white;
  font-family: poppins;
  font-size: 14px;
  margin-bottom: 15px;
  text-transform: uppercase;
  letter-spacing: 2px;
}
.oldlogin .social-container { display: flex; gap: 20px; }
.oldlogin .social-btn {
  width: 55px;
  height: 55px;
  border-radius: 50%;
  border: 0.6mm dashed white;
  background: transparent;
  color: white;
  font-size: 22px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: 0.25s;
}
.oldlogin .social-btn:hover { border-color: yellow; color: yellow; }
.oldlogin .light {
  position: absolute;
  right: 20px;
  bottom: 12px;
  width: 30px;
  height: 30px;
  cursor: pointer;
}
.oldlogin .light span {
  width: 30px;
  height: 30px;
  text-align: center;
  line-height: 30px;
  font-size: 26px;
  color: white;
}
.oldlogin .beam {
  position: absolute;
  top: 50%;
  right: 15px;
  transform: translate(0, -50%);
  clip-path: polygon(0 0, 0% 100%, 100% 50%);
  background: yellow;
  width: 100vw;
  height: 25vh;
  mix-blend-mode: multiply;
  z-index: 1;
  transition: 0.2s ease-out;
  transform-origin: 100% 50%;
  pointer-events: none;
  max-height: 0;
  overflow: hidden;
}
.oldlogin .beam.on { max-height: 25vh; }
.oldlogin .backlink {
  position: absolute;
  top: 28px;
  left: 30px;
  z-index: 3;
  background: none;
  border: none;
  color: white;
  font-family: poppins;
  font-size: 15px;
  letter-spacing: 1px;
  cursor: pointer;
  opacity: 0.65;
  transition: 0.25s;
}
.oldlogin .backlink:hover { opacity: 1; color: yellow; }
.oldlogin .guest {
  margin-top: 30px;
  background: none;
  border: none;
  color: white;
  font-family: poppins;
  font-size: 14px;
  letter-spacing: 1px;
  text-transform: uppercase;
  cursor: pointer;
  opacity: 0.6;
  transition: 0.25s;
}
.oldlogin .guest:hover { opacity: 1; color: yellow; }
`;
