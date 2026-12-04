// Логотип isands.ru: файл public/isands-logo.png
const LOGO_URL = `${import.meta.env.BASE_URL}isands-logo.png`;

export default function Logo() {
  return (
    <div className="logo">
      <a href="https://isands.ru" target="_blank" rel="noreferrer" className="logo-link" aria-label="Сайт isands.ru">
        <img className="logo-img" src={LOGO_URL} alt="isands.ru" width="32" height="32" />
        <span className="logo-name">ISANDS</span>
      </a>
      <a href="#/" className="logo-product">Forms</a>
    </div>
  );
}
