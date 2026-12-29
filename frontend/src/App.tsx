import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useResource } from "./api";
import { ResourceState } from "./components";
import { ProvincePicker } from "./ProvincePicker";
import { Hero } from "./Sky";
import {
  About,
  Analysis,
  Models,
  Overview,
  SevenDays,
  Tomorrow,
} from "./pages";
// Bản Android chỉ có phần dự báo, không kèm thông tin về dự án.
const forApp = import.meta.env.VITE_TARGET === "app";
const projectPages = ["/mo-hinh", "/gioi-thieu"];
const pages = [
  ["/", "Tổng quan"],
  ["/ngay-mai", "Dự báo ngày mai"],
  ["/bay-ngay", "Dự báo 7 ngày"],
  ["/phan-tich", "Phân tích tỉnh"],
  ["/mo-hinh", "Mô hình ML"],
  ["/gioi-thieu", "Giới thiệu"],
] as const;
const navigation = pages.filter(
  ([path]) => !forApp || !projectPages.includes(path),
);
// Storage can be blocked by browser privacy settings; the app still works.
function readProvince() {
  try {
    return localStorage.getItem("weather-province");
  } catch {
    return null;
  }
}
function saveProvince(value: string) {
  try {
    localStorage.setItem("weather-province", value);
  } catch {
    /* the choice just does not persist */
  }
}
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return scrolled;
}
export default function App() {
  const provinces = useResource<{ provinces: string[] }>("/provinces");
  const [selected, setSelected] = useState(() => readProvince() || "Ha Noi");
  const [menu, setMenu] = useState(false);
  const scrolled = useScrolled();
  const location = useLocation();
  const main = useRef<HTMLElement>(null);
  const header = useRef<HTMLElement>(null);
  const previous = useRef(location.pathname);
  const province = provinces.data?.provinces.includes(selected)
    ? selected
    : provinces.data?.provinces[0] || selected;
  const title =
    navigation.find(([path]) => path === location.pathname)?.[1] ||
    "Không tìm thấy trang";
  const showProvince = ["/", "/ngay-mai", "/bay-ngay", "/phan-tich"].includes(
    location.pathname,
  );
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(false);
    };
    const outside = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) setMenu(false);
    };
    window.addEventListener("keydown", escape);
    window.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("pointerdown", outside);
    };
  }, []);
  useEffect(() => {
    document.title = `${title} · Weather Report`;
    if (previous.current !== location.pathname) {
      main.current?.focus();
      window.scrollTo(0, 0);
      previous.current = location.pathname;
    }
  }, [location.pathname, title]);
  return (
    <>
      <a className="skip-link" href="#content">
        Bỏ qua điều hướng
      </a>
      <header
        ref={header}
        className={
          "topbar" + (scrolled ? " is-solid" : "") + (menu ? " is-open" : "")
        }
      >
        <div className="wrap topbar-inner">
          <Link
            to="/"
            className="brand"
            aria-label="Weather Report"
            onClick={() => setMenu(false)}
          >
            <img src="/mark.svg" width="40" height="40" alt="" />
            <span>Weather Report</span>
          </Link>
          <nav id="navigation" aria-label="Điều hướng chính">
            {navigation.map(([path, label]) => (
              <NavLink end to={path} key={path} onClick={() => setMenu(false)}>
                {label}
              </NavLink>
            ))}
          </nav>
          {showProvince && provinces.data && (
            <ProvincePicker
              provinces={provinces.data.provinces}
              value={province}
              onChange={(value) => {
                setSelected(value);
                saveProvince(value);
              }}
            />
          )}
          <button
            className="menu-button"
            aria-controls="navigation"
            aria-expanded={menu}
            aria-label={menu ? "Đóng điều hướng" : "Mở điều hướng"}
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>
      <main id="content" ref={main} tabIndex={-1} key={location.pathname}>
        {showProvince && !provinces.data ? (
          <>
            <Hero scene="week" title={title} />
            <div className="wrap lift">
              <ResourceState {...provinces} />
            </div>
          </>
        ) : (
          <Routes>
            <Route path="/" element={<Overview province={province} />} />
            <Route
              path="/ngay-mai"
              element={<Tomorrow province={province} />}
            />
            <Route
              path="/bay-ngay"
              element={<SevenDays province={province} />}
            />
            <Route
              path="/phan-tich"
              element={<Analysis province={province} />}
            />
            {!forApp && <Route path="/mo-hinh" element={<Models />} />}
            {!forApp && <Route path="/gioi-thieu" element={<About />} />}
            <Route
              path="*"
              element={
                <Hero
                  scene="week"
                  title={title}
                  description="Đường dẫn này không tồn tại hoặc đã đổi tên"
                >
                  <Link className="button on-sky" to="/">
                    Về tổng quan
                  </Link>
                </Hero>
              }
            />
          </Routes>
        )}
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <Link to="/" className="brand">
            <img src="/mark.svg" width="32" height="32" alt="" />
            <span>Weather Report</span>
          </Link>
          <p>Dự báo ước lượng, không phải bản tin thời tiết chính thức.</p>
          {!forApp && <Link to="/gioi-thieu">Giới thiệu</Link>}
        </div>
      </footer>
    </>
  );
}
