// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The services"

import { HudArrow } from "@/components/ui/hud-arrow";
import { SERVICE_CARDS, SERVICES_TITLE } from "@/data/services";

/**
 * The services block. The canvas draws its title and cards (`data-shot="hall-services"`), so for people
 * the heading and the list are only for screen readers; the robot form (no canvas) shows them as plain
 * text on the black page.
 */
export const ServicesBlock = ({ robot = false }: { robot?: boolean }) => {
  const hidden = robot ? "" : "sr-only";
  return (
    <section id="technology" data-shot="hall-services" className="relative h-scene-services" aria-labelledby="services-title">
      <h2 id="services-title" lang="en" className={`${hidden} pt-plate-y text-center font-display text-hero-kicker text-foreground uppercase`}>
        {SERVICES_TITLE.kicker} {SERVICES_TITLE.lines.join(" ")}
      </h2>
      
      {/* the carousel's controls: the canvas places the band over the cards and listens to it (drag, arrows) */}
      {!robot && (
        <div data-carousel aria-roledescription="carousel" aria-label="League technology" className="carousel absolute inset-x-0 top-0 select-none">
          <HudArrow to="prev" label="Previous feature" data-carousel-prev className="carousel-arrow carousel-arrow-prev pointer-coarse:hidden" />
          <HudArrow to="next" label="Next feature" data-carousel-next className="carousel-arrow carousel-arrow-next pointer-coarse:hidden" />
          {/* (on a phone or a tablet, instead of the arrows: one mark per card under the front one, its own lit) */}
          <div role="group" aria-label="Choose a feature" className="carousel-dots gap-carousel-dot-gap bg-background/85 px-carousel-dot-pad">
            {SERVICE_CARDS.map((card, i) => (
              <button
                key={card.no}
                type="button"
                data-carousel-dot={i}
                data-on={i === 2}
                aria-current={i === 2 ? "true" : undefined}
                aria-label={`${card.no} · ${card.title}`}
                className="group flex h-carousel-dot-hit w-carousel-dot items-center outline-none"
              >
                <span className="carousel-dot block h-carousel-dot-h w-full bg-foreground/35 transition-colors duration-[var(--duration-fast)] ease-entrance group-focus-visible:bg-foreground group-data-[on=true]:bg-accent" />
              </button>
            ))}
          </div>
          {/* (which card is in front: only said, not shown) */}
          <p data-carousel-count aria-live="polite" lang="en" className="sr-only">
            03 / 05 · {SERVICE_CARDS[2].title}
          </p>
        </div>
      )}
      <ul lang="en" className={`${hidden} mx-auto grid w-4/5 gap-plate-y pt-plate-y font-caption text-plate text-foreground uppercase md:w-1/2`}>
        {SERVICE_CARDS.map((card) => (
          <li key={card.no}>
            <h3 className="font-display">
              {card.no} · {card.title}
            </h3>
            <p>{card.text}</p>
            <p>{card.tags}</p>
          </li>
        ))}
      </ul>
    </section>
  );
};
