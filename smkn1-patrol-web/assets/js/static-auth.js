import {
  signInAdminWithGoogle,
  signOutAdmin,
  watchAdminAuthState
} from "./firebase-client.js";

window.StaticAdminAuth = {
  loginWithGoogle: signInAdminWithGoogle,
  logout: signOutAdmin,
  watchAuth: watchAdminAuthState
};
