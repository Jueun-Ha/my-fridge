
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// 소비기한 날짜 생성
function getDate(days) {
  const date = new Date(Date.now() + 9 * 60 * 60 * 1000);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// 5주차: 초기 기본 데이터 제공
app.get("/api/default-data", function (req, res) {
  res.json({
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

// public 폴더의 웹페이지 제공
app.use(express.static(path.join(__dirname, "public")));

// 서버 실행
app.listen(PORT, "0.0.0.0", function () {
  console.log("My Fridge 서버가 실행되었습니다.");
});

