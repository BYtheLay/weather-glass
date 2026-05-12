// ════════════════════════════════════════════════════════════════
//  WeatherGlass — app.js  (HOÀN CHỈNH — Giai đoạn 2 + 3)
//  Giai đoạn 3 thêm: Dynamic Background + LocalStorage
// ════════════════════════════════════════════════════════════════

// ── 1. CẤU HÌNH ──────────────────────────────────────────────────
const API_KEY = "1e79101b114ce7cb995e474439dd9873";
const BASE_URL = "https://api.openweathermap.org/data/2.5";
const GEO_URL = "https://api.openweathermap.org/geo/1.0";

// ── 2. DOM REFERENCES ────────────────────────────────────────────
const cityInput = document.getElementById("city-input");
const searchBtn = document.getElementById("search-btn");
const errorMsg = document.getElementById("error-msg");
const weatherCard = document.getElementById("weather-card");
const forecastCard = document.getElementById("forecast-card");

const elCityName = document.getElementById("city-name");
const elCityDate = document.getElementById("city-date");
const elTempValue = document.getElementById("temp-value");
const elWeatherIcon = document.getElementById("weather-icon");
const elWeatherDesc = document.getElementById("weather-desc");
const elFeelsLike = document.getElementById("feels-like");
const elHumidity = document.getElementById("humidity");
const elWindSpeed = document.getElementById("wind-speed");
const elPressure = document.getElementById("pressure");
const elVisibility = document.getElementById("visibility");
const elClouds = document.getElementById("clouds");
const elSunrise = document.getElementById("sunrise");
const elSunset = document.getElementById("sunset");
const forecastGrid = document.getElementById("forecast-grid");

const locationBtn = document.getElementById("location-btn");
const aqiCard = document.getElementById("aqi-card");
const elAqiBadge = document.getElementById("aqi-badge");
const elAqiNumber = document.getElementById("aqi-number");
const elAqiBarFill = document.getElementById("aqi-bar-fill");
const elAqiAdvice = document.getElementById("aqi-advice");
const elAqiPm25 = document.getElementById("aqi-pm25");
const elAqiPm10 = document.getElementById("aqi-pm10");
const elAqiO3 = document.getElementById("aqi-o3");
const elAqiNo2 = document.getElementById("aqi-no2");

// ── 3. AUTOCOMPLETE DROPDOWN ─────────────────────────────────────
const suggestionBox = document.createElement("ul");
suggestionBox.id = "suggestion-box";
cityInput
  .closest(".search-wrapper")
  .insertAdjacentElement("afterend", suggestionBox);

let debounceTimer = null;

cityInput.addEventListener("input", () => {
  const query = cityInput.value.trim();
  clearSuggestions();
  if (query.length < 2) return;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => fetchSuggestions(query), 400);
});

async function fetchSuggestions(query) {
  try {
    const url = `${GEO_URL}/direct?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const list = await res.json();
    renderSuggestions(list);
  } catch {
    /* bỏ qua lỗi gợi ý */
  }
}

function renderSuggestions(list) {
  clearSuggestions();
  if (!list || list.length === 0) return;
  list.forEach((place) => {
    const li = document.createElement("li");
    li.className = "suggestion-item";
    const statePart = place.state ? `${place.state}, ` : "";
    li.textContent = `${place.name}, ${statePart}${place.country}`;
    li.addEventListener("mousedown", () => {
      cityInput.value = place.name;
      clearSuggestions();
      fetchWeather(place.name);
    });
    suggestionBox.appendChild(li);
  });
}

function clearSuggestions() {
  suggestionBox.innerHTML = "";
}

document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-wrapper") && e.target !== suggestionBox) {
    clearSuggestions();
  }
});

// ════════════════════════════════════════════════════════════════
//  4. HÀM CHÍNH — fetchWeather
// ════════════════════════════════════════════════════════════════
async function fetchWeather(cityName) {
  setLoadingState(true);
  hideError();

  try {
    const res = await fetch(buildURL("weather", cityName));
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    const data = await res.json();

    updateCurrentWeatherUI(data);

    // ══ GIAI ĐOẠN 3 — [A] Dynamic Background ══
    const weatherMain = data.weather[0].main;
    const isNight = data.weather[0].icon.endsWith("n");
    updateBackground(weatherMain, isNight);

    // ══ GIAI ĐOẠN 3 — [B] Lưu thành phố vào localStorage ══
    localStorage.setItem("lastCity", cityName);

    // ══ TÍNH NĂNG MỚI — [C] AQI: dùng lat/lon từ data thời tiết ══
    // Không cần gọi thêm API geocoding — weather API đã trả về coord!
    const { lat, lon } = data.coord;
    fetchAirQuality(lat, lon); // gọi song song, không await → không block UI

    // Forecast
    const forecastRes = await fetch(buildURL("forecast", cityName));
    if (forecastRes.ok) {
      updateForecastUI(await forecastRes.json());
    }
  } catch (error) {
    console.error("[WeatherGlass]", error.message);
    handleError(error.message);
  } finally {
    setLoadingState(false);
  }
}

function buildURL(endpoint, cityName) {
  return `${BASE_URL}/${endpoint}?q=${encodeURIComponent(cityName)}&units=metric&lang=vi&appid=${API_KEY}`;
}

function handleError(msg) {
  if (msg.includes("HTTP_404")) {
    showError(
      '⚠️ Không tìm thấy thành phố. Hãy dùng tên tiếng Anh — vd: "Da Nang", "Ho Chi Minh City".',
    );
  } else if (msg.includes("HTTP_401")) {
    showError(
      "🔑 API Key chưa được kích hoạt. Vui lòng chờ ~2 giờ sau khi đăng ký rồi thử lại.",
    );
  } else if (msg.includes("Failed to fetch") || msg.includes("NetworkError")) {
    showError(
      "📡 Mất kết nối. Hãy kiểm tra internet và mở file qua Live Server.",
    );
  } else {
    showError(`❌ Lỗi: ${msg}`);
  }
}

// ════════════════════════════════════════════════════════════════
//  TÍNH NĂNG MỚI 1 — GEOLOCATION
//  Dùng tọa độ lat/lon để gọi API thay vì tên thành phố
// ════════════════════════════════════════════════════════════════
async function fetchWeatherByCoords(lat, lon) {
  setLoadingState(true);
  hideError();

  try {
    // Gọi API bằng lat/lon (khác buildURL dùng q=cityName)
    const url = `${BASE_URL}/weather?lat=${lat}&lon=${lon}&units=metric&lang=vi&appid=${API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    const data = await res.json();

    updateCurrentWeatherUI(data);
    updateBackground(data.weather[0].main, data.weather[0].icon.endsWith("n"));

    // Lưu tên thành phố tìm được vào localStorage
    localStorage.setItem("lastCity", data.name);

    // Gọi AQI bằng chính tọa độ vừa dùng
    fetchAirQuality(lat, lon);

    // Forecast bằng lat/lon
    const fcUrl = `${BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=metric&lang=vi&appid=${API_KEY}`;
    const fcRes = await fetch(fcUrl);
    if (fcRes.ok) updateForecastUI(await fcRes.json());
  } catch (error) {
    console.error("[WeatherGlass Geo]", error.message);
    handleError(error.message);
  } finally {
    setLoadingState(false);
    locationBtn.classList.remove("locating");
  }
}

// Event: click nút vị trí
locationBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showError("🚫 Trình duyệt của bạn không hỗ trợ Geolocation.");
    return;
  }

  locationBtn.classList.add("locating"); // bật animation xoay
  hideError();

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      fetchWeatherByCoords(latitude, longitude);
    },
    (err) => {
      locationBtn.classList.remove("locating");
      // err.code: 1=PERMISSION_DENIED, 2=UNAVAILABLE, 3=TIMEOUT
      if (err.code === 1) {
        showError(
          "🔒 Bạn đã từ chối quyền truy cập vị trí. Hãy cho phép trong cài đặt trình duyệt.",
        );
      } else {
        showError(
          "📍 Không lấy được vị trí. Vui lòng thử lại hoặc tìm thủ công.",
        );
      }
    },
    { timeout: 15000, maximumAge: 0, enableHighAccuracy: false }, // timeout 10s, cache vị trí 1 phút
  );
});

// ════════════════════════════════════════════════════════════════
//  TÍNH NĂNG MỚI 2 — AIR QUALITY INDEX (AQI)
//
//  API Chaining: weather API trả về coord.lat + coord.lon
//  → dùng ngay để gọi air_pollution endpoint
//  → không cần thêm bất kỳ API call nào để lấy tọa độ
//
//  AQI scale (OpenWeatherMap):
//    1 = Rất tốt   → xanh lá   (#6ee7a0)
//    2 = Tốt        → xanh nhạt (#b8e068)
//    3 = Trung bình → vàng      (#ffd166)
//    4 = Kém        → cam đỏ    (#ff8c5a)
//    5 = Rất kém    → tím       (#d67ff0)
// ════════════════════════════════════════════════════════════════
const AQI_CONFIG = {
  1: {
    label: "Rất tốt",
    advice:
      "✅ Không khí trong lành. Thoải mái hoạt động ngoài trời, không cần khẩu trang.",
  },
  2: {
    label: "Tốt",
    advice: "🟢 Chất lượng tốt. Có thể ra ngoài bình thường.",
  },
  3: {
    label: "Trung bình",
    advice:
      "🟡 Nhạy cảm nên hạn chế ra ngoài lâu. Nên đeo khẩu trang thông thường.",
  },
  4: {
    label: "Kém",
    advice:
      "🟠 Ô nhiễm cao. Nên đeo khẩu trang N95/KF94 khi ra ngoài, hạn chế vận động mạnh.",
  },
  5: {
    label: "Rất kém",
    advice:
      "🔴 Nguy hiểm! Hạn chế ra ngoài tối đa. Nếu bắt buộc, đeo khẩu trang N95 và di chuyển nhanh.",
  },
};

async function fetchAirQuality(lat, lon) {
  try {
    const url = `${BASE_URL}/air_pollution?lat=${lat}&lon=${lon}&appid=${API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();

    /*
      Cấu trúc JSON trả về:
      {
        list: [{
          main: { aqi: 2 },
          components: {
            pm2_5: 12.3,
            pm10:  18.5,
            o3:    45.2,
            no2:   8.1,
            ...
          }
        }]
      }
    */
    const aqi = data.list[0].main.aqi;
    const components = data.list[0].components;
    updateAqiUI(aqi, components);
  } catch (err) {
    console.warn("[WeatherGlass AQI]", err.message);
    // Lỗi AQI không block giao diện chính, ẩn card đi
    aqiCard.classList.add("hidden");
  }
}

function updateAqiUI(aqi, components) {
  const config = AQI_CONFIG[aqi];

  // Xóa class cũ, gán class mới cho tất cả elements màu
  [elAqiBadge, elAqiNumber, elAqiBarFill].forEach((el) => {
    el.className = el.className.replace(/aqi-\d/g, "").trim();
    el.classList.add(`aqi-${aqi}`);
  });

  // Cập nhật nội dung
  elAqiBadge.textContent = config.label;
  elAqiNumber.textContent = aqi;
  elAqiAdvice.textContent = config.advice;

  // Thành phần chi tiết (làm tròn 1 chữ số)
  elAqiPm25.textContent = `${components.pm2_5.toFixed(1)} μg/m³`;
  elAqiPm10.textContent = `${components.pm10.toFixed(1)} μg/m³`;
  elAqiO3.textContent = `${components.o3.toFixed(1)} μg/m³`;
  elAqiNo2.textContent = `${components.no2.toFixed(1)} μg/m³`;

  // Hiện card
  aqiCard.classList.remove("hidden");
}

// ════════════════════════════════════════════════════════════════
//  5. GIAI ĐOẠN 3 — DYNAMIC BACKGROUND
//
//  Cách hoạt động:
//    - Xóa toàn bộ class bg-* cũ trên <body>
//    - Thêm class mới tương ứng với weatherMain + isNight
//    - CSS transition 0.6s lo phần animation mượt
//
//  Bảng mapping weatherMain → class:
//    Clear (ngày)  → bg-clear
//    Clear (đêm)   → bg-night
//    Clouds        → bg-clouds
//    Rain/Drizzle  → bg-rain
//    Thunderstorm  → bg-thunderstorm
//    Snow          → bg-snow
//    Mist/Fog/Haze → bg-mist
// ════════════════════════════════════════════════════════════════
const BG_CLASSES = [
  "bg-clear",
  "bg-night",
  "bg-clouds",
  "bg-rain",
  "bg-thunderstorm",
  "bg-snow",
  "bg-mist",
];

function updateBackground(weatherMain, isNight) {
  // Xóa tất cả class bg-* cũ
  document.body.classList.remove(...BG_CLASSES);

  let newClass = "bg-clear"; // mặc định

  if (isNight) {
    // Ban đêm luôn dùng bg-night, bất kể trời mây hay quang
    // Ngoại lệ: mưa đêm, tuyết đêm vẫn giữ nguyên màu riêng
    if (["Rain", "Drizzle"].includes(weatherMain)) newClass = "bg-rain";
    else if (weatherMain === "Thunderstorm") newClass = "bg-thunderstorm";
    else if (weatherMain === "Snow") newClass = "bg-snow";
    else newClass = "bg-night";
  } else {
    // Ban ngày
    switch (weatherMain) {
      case "Clear":
        newClass = "bg-clear";
        break;
      case "Clouds":
        newClass = "bg-clouds";
        break;
      case "Rain":
      case "Drizzle":
        newClass = "bg-rain";
        break;
      case "Thunderstorm":
        newClass = "bg-thunderstorm";
        break;
      case "Snow":
        newClass = "bg-snow";
        break;
      case "Mist":
      case "Smoke":
      case "Haze":
      case "Dust":
      case "Fog":
      case "Sand":
      case "Ash":
      case "Squall":
      case "Tornado":
        newClass = "bg-mist";
        break;
      default:
        newClass = "bg-clear";
    }
  }

  document.body.classList.add(newClass);
}

// ════════════════════════════════════════════════════════════════
//  6. CẬP NHẬT DOM — THỜI TIẾT HIỆN TẠI
// ════════════════════════════════════════════════════════════════
function updateCurrentWeatherUI(data) {
  elCityName.textContent = `${data.name}, ${data.sys.country}`;
  elCityDate.textContent = formatDate(new Date());
  elTempValue.textContent = Math.round(data.main.temp);

  elWeatherIcon.src = `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;
  elWeatherIcon.alt = data.weather[0].description;
  elWeatherDesc.textContent = capitalize(data.weather[0].description);

  elFeelsLike.textContent = `${Math.round(data.main.feels_like)}°C`;
  elHumidity.textContent = `${data.main.humidity}%`;
  elPressure.textContent = `${data.main.pressure} hPa`;
  elClouds.textContent = `${data.clouds.all}%`;
  elWindSpeed.textContent = `${(data.wind.speed * 3.6).toFixed(1)} km/h`;
  elVisibility.textContent = `${(data.visibility / 1000).toFixed(1)} km`;
  elSunrise.textContent = formatUnixTime(data.sys.sunrise, data.timezone);
  elSunset.textContent = formatUnixTime(data.sys.sunset, data.timezone);

  weatherCard.classList.remove("hidden");
}

// ════════════════════════════════════════════════════════════════
//  7. CẬP NHẬT DOM — DỰ BÁO 5 NGÀY
// ════════════════════════════════════════════════════════════════
function updateForecastUI(forecastData) {
  const dailyForecasts = getDailyForecasts(forecastData.list);
  forecastGrid.innerHTML = "";
  const dayNames = ["CN", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

  dailyForecasts.forEach((item) => {
    const date = new Date(item.dt * 1000);
    const card = document.createElement("div");
    card.className = "forecast-item";
    card.innerHTML = `
      <p class="fc-day">${dayNames[date.getDay()]}</p>
      <img class="fc-icon" src="https://openweathermap.org/img/wn/${item.weather[0].icon}@2x.png" alt="" />
      <p class="fc-temp-max">${Math.round(item.main.temp_max)}°</p>
      <p class="fc-temp-min">${Math.round(item.main.temp_min)}°</p>
    `;
    forecastGrid.appendChild(card);
  });
  forecastCard.classList.remove("hidden");
}

function getDailyForecasts(list) {
  const today = new Date().toDateString();
  const seen = new Set();
  const result = [];
  for (const item of list) {
    const date = new Date(item.dt * 1000);
    const dateStr = date.toDateString();
    if (dateStr === today) continue;
    if (!seen.has(dateStr) && date.getHours() >= 9) {
      seen.add(dateStr);
      result.push(item);
    }
    if (result.length === 5) break;
  }
  return result;
}

// ════════════════════════════════════════════════════════════════
//  8. UTILITY FUNCTIONS
// ════════════════════════════════════════════════════════════════
function formatDate(date) {
  return date.toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatUnixTime(unix, offset) {
  const d = new Date((unix + offset) * 1000);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
}

function setLoadingState(isLoading) {
  weatherCard.classList.toggle("loading", isLoading);
  searchBtn.disabled = isLoading;
  searchBtn.textContent = isLoading ? "..." : "Tìm";
}

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.remove("hidden");
}

function hideError() {
  errorMsg.classList.add("hidden");
}

// ════════════════════════════════════════════════════════════════
//  9. EVENT LISTENERS
// ════════════════════════════════════════════════════════════════
searchBtn.addEventListener("click", () => {
  const city = cityInput.value.trim();
  if (!city) {
    showError("🏙️ Vui lòng nhập tên thành phố.");
    return;
  }
  clearSuggestions();
  fetchWeather(city);
});

cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    clearSuggestions();
    searchBtn.click();
  }
  if (e.key === "Escape") clearSuggestions();
});

// ════════════════════════════════════════════════════════════════
//  10. GIAI ĐOẠN 3 — KHỞI ĐỘNG VỚI LOCALSTORAGE
//
//  Thứ tự ưu tiên:
//    1. Đọc lastCity từ localStorage  → dùng nếu có
//    2. Không có gì trong storage     → fallback về 'Hanoi'
//
//  Kết quả: F5 trang → tự động load thành phố vừa tìm lần trước
// ════════════════════════════════════════════════════════════════
const lastCity = localStorage.getItem("lastCity") || "Hanoi";
fetchWeather(lastCity);
