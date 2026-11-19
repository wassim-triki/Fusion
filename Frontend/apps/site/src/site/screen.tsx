import { asset } from "@/content";

export type Crop = { x: number; y: number; w: number; h: number };

const FULL: Crop = { x: 0, y: 0, w: 1440, h: 900 };

export function cropStyle({ x, y, w, h }: Crop = FULL): React.CSSProperties {
  return { "--x": x, "--y": y, "--w": w, "--h": h } as React.CSSProperties;
}

/** One real Fusion screen in both themes; the page shows the one matching the device. */
export function Screen({ name, alt, hidden }: { name: string; alt: string; hidden?: boolean }) {
  return (
    <>
      {(["light", "dark"] as const).map((theme) => (
        <img
          key={theme}
          className={`t-${theme}`}
          loading="lazy"
          src={asset(`/screens/${theme}/${name}.jpg`)}
          alt={alt}
          hidden={hidden}
        />
      ))}
    </>
  );
}

export function Shot({ name, alt, crop }: { name: string; alt: string; crop: Crop }) {
  return (
    <div className="shot">
      <div className="crop" style={cropStyle(crop)}>
        <Screen name={name} alt={alt} />
      </div>
    </div>
  );
}
