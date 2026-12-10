console.log ("새로운 로그인 서버 실행 중");
const express = require("express");
const path = require("path");
const session = require("express-session");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// 로그인 상태 관리
app.set("trust proxy", 1);

app.use(session({
  secret: process.env.SESSION_SECRET ||
    crypto.randomBytes(32).toString("hex"),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: "auto",
    maxAge: 2 * 60 * 60 * 1000
  }
}));

// 5주차: 과제 시연용 기본 계정
const users = [
  { username: "test", password: "test1234" },
  { username: "admin", password: "admin1234" }
];

// 로그인 페이지 제공
app.get("/login", function (req, res) {
  res.sendFile(path.join(__dirname, "login.html"));
});

// 아이디와 비밀번호 확인
app.post("/login", function (req, res) {
  const { username, password } = req.body;

  const user = users.find(function (item) {
    return item.username === username &&
           item.password === password;
  });

  if (!user) {
    return res.status(401).send(
      '아이디 또는 비밀번호가 틀렸습니다. <a href="/login">다시 로그인</a>'
    );
  }

  req.session.regenerate(function (error) {
    if (error) return res.sendStatus(500);

    req.session.username = user.username;

    req.session.save(function (error) {
      if (error) return res.sendStatus(500);
      res.redirect(303, "/");
    });
  });
});

// 로그아웃
app.post("/logout", function (req, res) {
  req.session.destroy(function (error) {
    if (error) return res.sendStatus(500);
    res.clearCookie("connect.sid");
    res.redirect(303, "/login");
  });
});

// 로그인하지 않은 사용자의 접근 제한
app.use(function (req, res, next) {
  if (!req.session.username) {
    if (req.path.startsWith("/api/")) {
      return res.status(401).json({ error: "로그인 필요" });
    }
    return res.redirect("/login");
  }
  next();
});

// 한국 날짜 기준 소비기한 계산
function getDate(days) {
  const date = new Date(Date.now() + 9 * 60 * 60 * 1000);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// 5주차: 초기 기본 콘텐츠 제공
app.get("/api/default-data", function (req, res) {
  res.set("Cache-Control", "no-store");

  res.json({
    username: req.session.username,
    foods: [
      { id: 1, name: "우유", quantity: 1, expiry: getDate(-2), category: "기타" },
      { id: 2, name: "두부", quantity: 2, expiry: getDate(1), category: "기타" },
      { id: 3, name: "요거트", quantity: 3, expiry: getDate(3), category: "기타" },
      { id: 4, name: "달걀", quantity: 6, expiry: getDate(7), category: "기타" },
      { id: 5, name: "사과", quantity: 4, expiry: getDate(10), category: "기타" }
    ],
    shoppingItems: [
      { id: 1, name: "양파", checked: false },
      { id: 2, name: "치즈", checked: false },
      { id: 3, name: "닭가슴살", checked: false }
    ]
  });
});

// 기존 웹페이지 제공
app.use(express.static(path.join(__dirname, "public")));

// 서버 실행
app.listen(PORT, "0.0.0.0", function () {
  console.log("My Fridge 서버가 실행되었습니다.");
});
