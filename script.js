/* ==========================================
   DEVIL SHORTS
   Main JavaScript
   Firebase Web App
========================================== */

/* 1. FIREBASE CONFIGURATION
   নিজের Firebase project-এর config বসাবে।
*/


const firebaseConfig = {
  apiKey: "AIzaSyBs9DcLq258zLIlmD-isDwESzMFUN5od3Y",
  authDomain: "devil-web-78430.firebaseapp.com",
  databaseURL: "https://devil-web-78430-default-rtdb.firebaseio.com",
  projectId: "devil-web-78430",
  storageBucket: "devil-web-78430.firebasestorage.app",
  messagingSenderId: "604726544911",
  appId: "1:604726544911:web:e80da128533457df22717a"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();
const rtdb = firebase.database();


if (firebaseConfig.apiKey === "YOUR_API_KEY") {
  console.warn("Firebase config এখনো সেট করা হয়নি।");
}

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

const googleProvider = new firebase.auth.GoogleAuthProvider();
const facebookProvider = new firebase.auth.FacebookAuthProvider();
const twitterProvider = new firebase.auth.TwitterAuthProvider();

/* 2. APP STATE */

let currentUser = null;
let currentFeed = "foryou";
let currentVideoId = null;
let authMode = "login";
let confirmationResult = null;
let recaptchaVerifier = null;
let currentVideos = [];
let unsubscribeFeed = null;

const $ = (id) => document.getElementById(id);

function showMessage(id, message) {
  const element = $(id);
  if (element) element.textContent = message;
}

function showAuth() {
  $("authModal")?.classList.remove("hidden");
}

function hideAuth() {
  $("authModal")?.classList.add("hidden");
}

function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.add("hidden");
  });

  $(screenId)?.classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.screen === screenId
    );
  });
}

/* 3. AUTH TABS */

function setAuthMode(mode) {
  authMode = mode;

  $("loginTab")?.classList.toggle("active", mode === "login");
  $("signupTab")?.classList.toggle("active", mode === "signup");

  $("authName")?.classList.toggle("hidden", mode === "login");

  if ($("authSubmit")) {
    $("authSubmit").textContent =
      mode === "login" ? "Login" : "Create Account";
  }

  showMessage("authMessage", "");
}

$("loginTab")?.addEventListener("click", () => {
  setAuthMode("login");
});

$("signupTab")?.addEventListener("click", () => {
  setAuthMode("signup");
});

$("closeAuth")?.addEventListener("click", hideAuth);

$("profileLoginBtn")?.addEventListener("click", showAuth);

/* 4. EMAIL LOGIN / SIGNUP */

$("authForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = $("authEmail").value.trim().toLowerCase();
  const password = $("authPassword").value;
  const name = $("authName").value.trim();

  if (!email || !password) {
    return showMessage("authMessage", "Email ও Password দিন।");
  }

  if (password.length < 6) {
    return showMessage(
      "authMessage",
      "Password কমপক্ষে ৬ অক্ষরের হতে হবে।"
    );
  }

  try {
    showMessage("authMessage", "Please wait...");

    let result;

    if (authMode === "signup") {
      if (!name) {
        return showMessage("authMessage", "আপনার নাম লিখুন।");
      }

      result = await auth.createUserWithEmailAndPassword(
        email,
        password
      );

      await result.user.updateProfile({
        displayName: name
      });

      await saveUserProfile(result.user);

    } else {
      result = await auth.signInWithEmailAndPassword(
        email,
        password
      );
    }

    hideAuth();

  } catch (error) {
    showMessage("authMessage", friendlyError(error));
  }
});

/* 5. SOCIAL LOGIN */

async function socialLogin(provider) {
  try {
    await auth.signInWithPopup(provider);
    hideAuth();
  } catch (error) {
    showMessage("authMessage", friendlyError(error));
  }
}

$("googleLogin")?.addEventListener("click", () => {
  socialLogin(googleProvider);
});

$("facebookLogin")?.addEventListener("click", () => {
  socialLogin(facebookProvider);
});

$("twitterLogin")?.addEventListener("click", () => {
  socialLogin(twitterProvider);
});

/* 6. PHONE OTP LOGIN */

function setupRecaptcha() {
  if (recaptchaVerifier) return;

  recaptchaVerifier = new firebase.auth.RecaptchaVerifier(
    "recaptcha-container",
    { size: "normal" }
  );

  recaptchaVerifier.render();
}

$("phoneLogin")?.addEventListener("click", async () => {
  const phone = $("authPhone").value.trim();

  if (!phone) {
    return showMessage(
      "authMessage",
      "Country code-সহ ফোন নম্বর লিখুন। যেমন +8801XXXXXXXXX"
    );
  }

  try {
    setupRecaptcha();

    showMessage("authMessage", "OTP পাঠানো হচ্ছে...");

    confirmationResult = await auth.signInWithPhoneNumber(
      phone,
      recaptchaVerifier
    );

    const otp = prompt("আপনার ফোনে আসা OTP লিখুন:");

    if (!otp) return;

    const result = await confirmationResult.confirm(otp);

    await saveUserProfile(result.user);

    hideAuth();

  } catch (error) {
    showMessage("authMessage", friendlyError(error));

    if (recaptchaVerifier) {
      recaptchaVerifier.clear();
      recaptchaVerifier = null;
    }
  }
});

/* 7. FRIENDLY ERROR */

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use": "এই Email দিয়ে অ্যাকাউন্ট আছে।",
    "auth/invalid-email": "সঠিক Email লিখুন।",
    "auth/weak-password": "আরও শক্তিশালী Password ব্যবহার করুন।",
    "auth/user-not-found": "এই অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "Password সঠিক নয়।",
    "auth/popup-blocked": "Popup Block হয়েছে। অন্য ব্রাউজারে চেষ্টা করুন।",
    "auth/account-exists-with-different-credential":
      "এই Email অন্য Login পদ্ধতিতে ব্যবহৃত হয়েছে।"
  };

  return messages[error.code] || error.message || "একটি সমস্যা হয়েছে।";
}

/* 8. USER PROFILE */

async function saveUserProfile(user) {
  if (!user) return;

  const userRef = db.collection("users").doc(user.uid);
  const snapshot = await userRef.get();

  if (!snapshot.exists) {
    await userRef.set({
      uid: user.uid,
      name: user.displayName || "DEVIL User",
      email: user.email || "",
      phone: user.phoneNumber || "",
      photo: user.photoURL || "",
      followers: [],
      following: [],
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  }
}

async function loadProfile() {
  if (!currentUser) return;

  const doc = await db.collection("users")
    .doc(currentUser.uid).get();

  const data = doc.data() || {};

  $("profileName").textContent =
    data.name || currentUser.displayName || "User";

  $("profileUsername").textContent =
    "@" + (currentUser.uid.slice(0, 10));

  $("profileAvatar").textContent =
    (data.name || "D").charAt(0).toUpperCase();

  $("followersCount").textContent =
    (data.followers || []).length;

  $("followingCount").textContent =
    (data.following || []).length;

  $("likesCount").textContent = data.likes || 0;
}

/* 9. AUTH STATE */

auth.onAuthStateChanged(async (user) => {
  currentUser = user;

  if (user) {
    await saveUserProfile(user);
    await loadProfile();
    loadInbox();
  } else {
    $("profileName").textContent = "Guest User";
    $("profileUsername").textContent = "@guest";
    $("profileAvatar").textContent = "D";

    $("followersCount").textContent = "0";
    $("followingCount").textContent = "0";
    $("likesCount").textContent = "0";

    $("messageList").innerHTML =
      '<p class="muted">লগইন করলে মেসেজ দেখতে পাবে।</p>';
  }
});

/* 10. FEED LISTENER */

function listenToFeed(feedType = "foryou") {
  currentFeed = feedType;

  if (unsubscribeFeed) {
    unsubscribeFeed();
    unsubscribeFeed = null;
  }

  let query = db.collection("videos")
    .where("status", "==", "published")
    .orderBy("createdAt", "desc")
    .limit(30);

  unsubscribeFeed = query.onSnapshot(snapshot => {
    let videos = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    if (feedType === "following" && currentUser) {
      db.collection("users").doc(currentUser.uid).get()
        .then(userDoc => {
          const following = userDoc.data()?.following || [];

          renderFeed(
            videos.filter(video =>
              following.includes(video.uid)
            )
          );
        });
      return;
    }

    if (feedType === "community") {
      videos = videos.filter(video =>
        (video.hashtags || []).some(tag =>
          ["stem", "science", "technology", "education"]
            .includes(tag.toLowerCase().replace("#", ""))
        )
      );
    }

    renderFeed(videos);

  }, error => {
    console.error("Feed error:", error);
    showFeedError("ভিডিও লোড করা যাচ্ছে না।");
  });
}

/* 11. RENDER VIDEO FEED */

function renderFeed(videos) {
  currentVideos = videos;

  const feed = $("videoFeed");
  if (!feed) return;

  if (!videos.length) {
    feed.innerHTML = `
      <div class="empty-feed">
        <div class="empty-icon">▶</div>
        <h2>No Videos Yet</h2>
        <p>প্রথম ভিডিও আপলোড করে শুরু করো!</p>
      </div>`;
    return;
  }

  feed.innerHTML = "";

  videos.forEach(video => {
    const card = document.createElement("article");
    card.className = "video-card";

    const videoElement = document.createElement("video");
    videoElement.src = video.videoURL;
    videoElement.playsInline = true;
    videoElement.loop = true;
    videoElement.preload = "metadata";
    videoElement.controls = false;

    videoElement.addEventListener("click", () => {
      if (!currentUser) {
        showAuth();
        return;
      }

      if (videoElement.paused) {
        videoElement.play().catch(() => {});
      } else {
        videoElement.pause();
      }
    });

    const overlay = document.createElement("div");
    overlay.className = "video-overlay";

    const info = document.createElement("div");
    info.className = "video-info";

    const creator = document.createElement("h3");
    creator.textContent = "@" + (video.username || "DEVIL User");

    const caption = document.createElement("p");
    caption.textContent = video.caption || "";

    const actions = $("videoActionsTemplate")
      .content.cloneNode(true);

    const likeBtn = actions.querySelector(".like-btn");
    const commentBtn = actions.querySelector(".comment-btn");
    const shareBtn = actions.querySelector(".share-btn");
    const followBtn = actions.querySelector(".follow-btn");

    const likeCount = document.createElement("small");
    likeCount.textContent = video.likes || 0;
    likeBtn.appendChild(likeCount);

    likeBtn.addEventListener("click", () => {
      toggleLike(video.id, likeBtn);
    });

    commentBtn.addEventListener("click", () => {
      openComments(video.id);
    });

    shareBtn.addEventListener("click", () => {
      shareVideo(video);
    });

    followBtn.addEventListener("click", () => {
      toggleFollow(video.uid);
    });

    info.append(creator, caption);

    card.append(videoElement, overlay, info, actions);
    feed.appendChild(card);
  });
}

function showFeedError(message) {
  $("videoFeed").innerHTML = `
    <div class="empty-feed">
      <h2>Oops!</h2>
      <p>${message}</p>
    </div>`;
}

/* 12. FEED TABS */

document.querySelectorAll(".feed-tabs button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".feed-tabs button")
      .forEach(item => item.classList.remove("active"));

    button.classList.add("active");

    listenToFeed(button.dataset.feed);
  });
});

/* 13. VIDEO UPLOAD PREVIEW */

$("videoFile")?.addEventListener("change", event => {
  const file = event.target.files[0];

  if (!file) return;

  if (!file.type.startsWith("video/")) {
    return showMessage("uploadStatus", "ভিডিও ফাইল নির্বাচন করুন।");
  }

  const maxSize = 100 * 1024 * 1024;

  if (file.size > maxSize) {
    return showMessage(
      "uploadStatus",
      "ভিডিওটি ১০০ MB-এর মধ্যে রাখুন।"
    );
  }

  const preview = $("videoPreview");
  preview.src = URL.createObjectURL(file);
  preview.classList.remove("hidden");
});

/* 14. UPLOAD VIDEO */

$("uploadBtn")?.addEventListener("click", async () => {
  if (!currentUser) {
    showAuth();
    return;
  }

  const file = $("videoFile").files[0];
  const caption = $("videoCaption").value.trim();
  const hashtags = $("videoHashtags").value
    .split(/\s+/)
    .filter(tag => tag.startsWith("#"));

  if (!file) {
    return showMessage("uploadStatus", "একটি ভিডিও নির্বাচন করুন।");
  }

  try {
    $("uploadBtn").disabled = true;
    showMessage("uploadStatus", "ভিডিও আপলোড হচ্ছে...");

    const fileName = Date.now() + "_" +
      file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    const storageRef = storage.ref(
      `videos/${currentUser.uid}/${fileName}`
    );

    const uploadTask = storageRef.put(file);

    await new Promise((resolve, reject) => {
      uploadTask.on(
        "state_changed",
        snapshot => {
          const percent = Math.round(
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100
          );

          showMessage("uploadStatus", `Uploading ${percent}%`);
        },
        reject,
        resolve
      );
    });

    const videoURL = await uploadTask.snapshot.ref.getDownloadURL();

    await db.collection("videos").add({
      uid: currentUser.uid,
      username: currentUser.displayName || "DEVIL User",
      videoURL,
      caption,
      hashtags,
      likes: 0,
      commentsCount: 0,
      status: "published",
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    $("videoFile").value = "";
    $("videoCaption").value = "";
    $("videoHashtags").value = "";
    $("videoPreview").classList.add("hidden");

    showMessage("uploadStatus", "ভিডিও সফলভাবে আপলোড হয়েছে!");

    showScreen("homeScreen");
    listenToFeed("foryou");

  } catch (error) {
    console.error(error);
    showMessage("uploadStatus", friendlyError(error));
  } finally {
    $("uploadBtn").disabled = false;
  }
});

/* 15. LIKE SYSTEM */

async function toggleLike(videoId, button) {
  if (!currentUser) return showAuth();

  const likeRef = db.collection("videos")
    .doc(videoId)
    .collection("likes")
    .doc(currentUser.uid);

  try {
    const snapshot = await likeRef.get();

    if (snapshot.exists) {
      await likeRef.delete();
      button.classList.remove("liked");
    } else {
      await likeRef.set({
        uid: currentUser.uid,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

      button.classList.add("liked");
    }
  } catch (error) {
    console.error("Like error:", error);
    alert("Like করা যায়নি। আবার চেষ্টা করো।");
  }
}

/* 16. COMMENT SYSTEM */

function openComments(videoId) {
  if (!currentUser) return showAuth();

  currentVideoId = videoId;
  $("commentModal").classList.remove("hidden");

  loadComments(videoId);
}

async function loadComments(videoId) {
  const list = $("commentList");
  list.innerHTML = "<p>Loading comments...</p>";

  try {
    const snapshot = await db.collection("videos")
      .doc(videoId)
      .collection("comments")
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();

    list.innerHTML = "";

    snapshot.forEach(doc => {
      const comment = doc.data();

      const item = document.createElement("p");
      item.style.padding = "10px";
      item.style.borderBottom = "1px solid #303040";

      const author = document.createElement("strong");
      author.textContent = (comment.username || "User") + ": ";

      const message = document.createElement("span");
      message.textContent = comment.text || "";

      item.append(author, message);
      list.appendChild(item);
    });

    if (!snapshot.size) {
      list.textContent = "এখনো কোনো Comment নেই।";
    }

  } catch (error) {
    list.textContent = "Comments লোড করা যায়নি।";
  }
}

$("closeComments")?.addEventListener("click", () => {
  $("commentModal").classList.add("hidden");
});

$("commentForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) return showAuth();

  const text = $("commentInput").value.trim();

  if (!text || !currentVideoId) return;

  try {
    await db.collection("videos")
      .doc(currentVideoId)
      .collection("comments")
      .add({
        uid: currentUser.uid,
        username: currentUser.displayName || "User",
        text,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

    $("commentInput").value = "";
    loadComments(currentVideoId);

  } catch (error) {
    alert("Comment পাঠানো যায়নি।");
  }
});

/* 17. FOLLOW SYSTEM */

async function toggleFollow(targetUid) {
  if (!currentUser) return showAuth();

  if (!targetUid || targetUid === currentUser.uid) return;

  const myRef = db.collection("users").doc(currentUser.uid);
  const theirRef = db.collection("users").doc(targetUid);

  try {
    await db.runTransaction(async transaction => {
      const myDoc = await transaction.get(myRef);
      const theirDoc = await transaction.get(theirRef);

      const myFollowing = myDoc.data()?.following || [];
      const theirFollowers = theirDoc.data()?.followers || [];

      if (myFollowing.includes(targetUid)) {
        transaction.update(myRef, {
          following: firebase.firestore.FieldValue.arrayRemove(targetUid)
        });

        transaction.update(theirRef, {
          followers: firebase.firestore.FieldValue.arrayRemove(currentUser.uid)
        });
      } else {
        transaction.update(myRef, {
          following: firebase.firestore.FieldValue.arrayUnion(targetUid)
        });

        transaction.update(theirRef, {
          followers: firebase.firestore.FieldValue.arrayUnion(currentUser.uid)
        });
      }
    });

    await loadProfile();

  } catch (error) {
    console.error("Follow error:", error);
  }
}

/* 18. SHARE VIDEO */

async function shareVideo(video) {
  const shareURL = video.videoURL;

  if (navigator.share) {
    try {
      await navigator.share({
        title: "DEVIL SHORTS",
        text: video.caption || "Watch this video!",
        url: shareURL
      });
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error(error);
      }
    }
  } else {
    try {
      await navigator.clipboard.writeText(shareURL);
      alert("ভিডিও লিংক কপি হয়েছে!");
    } catch (error) {
      alert("Share করা যায়নি।");
    }
  }
}

/* 19. SEARCH */

async function searchVideos(searchText) {
  const results = $("searchResults");
  const query = searchText.trim().toLowerCase();

  if (!query) {
    results.textContent = "কিছু লিখে Search করুন।";
    return;
  }

  results.innerHTML = "<p>Searching...</p>";

  try {
    const snapshot = await db.collection("videos")
      .where("status", "==", "published")
      .limit(100)
      .get();

    const matches = snapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(video => {
        const caption = (video.caption || "").toLowerCase();
        const username = (video.username || "").toLowerCase();
        const tags = (video.hashtags || []).join(" ").toLowerCase();

        return caption.includes(query) ||
          username.includes(query) ||
          tags.includes(query);
      });

    results.innerHTML = "";

    if (!matches.length) {
      results.textContent = "কোনো ভিডিও পাওয়া যায়নি।";
      return;
    }

    matches.forEach(video => {
      const item = document.createElement("p");
      item.textContent = "▶ @" + video.username + " — " +
        (video.caption || "Video");

      item.style.padding = "12px";
      item.style.background = "#20202e";
      item.style.marginBottom = "8px";
      item.style.borderRadius = "10px";

      item.addEventListener("click", () => {
        showScreen("homeScreen");
        listenToFeed("foryou");
        showAuth();
      });

      results.appendChild(item);
    });

  } catch (error) {
    results.textContent = "Search করা যায়নি।";
  }
}

$("searchOpen")?.addEventListener("click", () => {
  showScreen("s
