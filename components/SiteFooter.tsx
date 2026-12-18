import Link from "next/link";
import type { SiteSocial } from "@/app/lib/loadSiteChrome";
import { SITE_CONTACT_EMAIL } from "@/app/lib/siteLegal";
import { SocialIcon } from "@/components/site/icons";

type Props = {
  socials: SiteSocial[];
  customOrderHref: string | null;
};

export function SiteFooter({ socials, customOrderHref }: Props) {
  const telegram = socials.find((s) => s.id === "telegram");
  return (
    <footer className="hs-footer" data-site-footer>
      <div className="hs-wrap hs-footer__grid">
        <div className="hs-footer__brand">
          <Link href="/" className="hs-logo hs-logo--sm">
            <span className="hs-logo__text">
              Illu<span className="hs-logo__accent">Cards</span>
            </span>
          </Link>
          <p className="hs-footer__tagline">Коллекционные карточки с 3D и варио-эффектом</p>
          {socials.length > 0 ? (
            <div className="hs-footer__socials">
              {socials.map((s) => (
                <a
                  key={s.id}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`hs-icon-btn hs-social hs-social--${s.id}`}
                  aria-label={s.label}
                >
                  <SocialIcon id={s.id} className="hs-icon" />
                </a>
              ))}
            </div>
          ) : null}
        </div>
        <nav className="hs-footer__nav" aria-label="Разделы">
          <Link href="/shop">Каталог</Link>
          <Link href="/collection">Коллекции</Link>
          {customOrderHref ? <Link href={customOrderHref}>Своя карточка</Link> : null}
          <Link href="/#promo">Акции</Link>
          <Link href="/account">Личный кабинет</Link>
          <Link href="/contacts">Контакты</Link>
        </nav>
        <div className="hs-footer__contacts">
          {telegram ? (
            <a
              href={telegram.href}
              target="_blank"
              rel="noopener noreferrer"
              className="hs-btn hs-btn--ghost hs-btn--sm"
            >
              Написать в Telegram
            </a>
          ) : null}
          <a href={`mailto:${SITE_CONTACT_EMAIL}`} className="hs-footer__mail">
            {SITE_CONTACT_EMAIL}
          </a>
        </div>
      </div>
      <div className="hs-wrap hs-footer__legal">
        <span>© {new Date().getFullYear()} IlluCards</span>
        <Link href="/privacy">Политика конфиденциальности</Link>
        <Link href="/offer">Публичная оферта</Link>
      </div>
    </footer>
  );
}
