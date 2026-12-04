import rocky from "../../assets/events/2025-07-08.jpg";
import january from "../../assets/events/2026-01-20.jpg";
import januarySelfie from "../../assets/events/2026-01-20-02.jpg";
import july from "../../assets/events/2026-07-14.jpg";
import venue from "../../assets/events/2025-10-14-kyst-boardroom.jpg";
import september from "../../assets/events/2026-09-15.jpg";
import septemberHardware from "../../assets/events/2026-09-15-02.jpg";
import october from "../../assets/events/2026-10-13.png";
import november from "../../assets/events/2026-11-10.jpg";
import novemberWide from "../../assets/events/2026-11-10-02.jpg";
export const photos = {
  november: {
    src: november,
    alt: "Members around the table at the November meetup, watching a demo on a laptop",
    caption: "10 November 2026, Kyst Busselton",
    date: "2026-11-10",
  },
  novemberWide: {
    src: novemberWide,
    alt: "A wide view of the Kyst Boardroom with the group gathered at one end of the long table",
    caption: "The whole room, same evening",
    date: "2026-11-10",
  },
  october: {
    src: october,
    alt: "Members sharing a presentation around the table at the October meetup",
    caption: "13 October 2026, Kyst Busselton",
    date: "2026-10-13",
    panorama: true,
  },
  september: {
    src: september,
    alt: "Members gathered around the table at the September meetup",
    caption: "15 September 2026, Kyst Busselton",
    date: "2026-09-15",
  },
  septemberHardware: {
    src: septemberHardware,
    alt: "A member demonstrating a circuit board and connected hardware at the September meetup",
    caption: "A hardware demo at the September meetup",
    date: "2026-09-15",
  },
  rocky: {
    src: rocky,
    alt: "Members gathered around an outdoor table at Rocky Ridge",
    caption: "8 July 2025, Rocky Ridge Busselton",
    date: "2025-07-08",
  },
  january: {
    src: january,
    alt: "Members sharing ideas around the Kyst boardroom table at the January meetup",
    caption: "20 January 2026, Kyst Busselton",
    date: "2026-01-20",
  },
  januarySelfie: {
    src: januarySelfie,
    alt: "A group selfie around the boardroom table at the January meetup",
    caption: "Earlier the same evening, 6:30pm",
    date: "2026-01-20",
  },
  july: {
    src: july,
    alt: "The July Mastermind group around the boardroom table with a presentation on screen",
    caption: "14 July 2026, Kyst Busselton",
    date: "2026-07-14",
  },
  venue: {
    src: venue,
    alt: "The long table, chairs and projector in the Kyst Boardroom",
    caption: "Kyst Boardroom, Busselton",
    date: "2025-10-14",
  },
};
export const photoForDate = (date: string) =>
  Object.values(photos).find(
    (p) =>
      p.date === date &&
      p !== photos.venue &&
      p !== photos.septemberHardware &&
      p !== photos.januarySelfie &&
      p !== photos.novemberWide,
  );
