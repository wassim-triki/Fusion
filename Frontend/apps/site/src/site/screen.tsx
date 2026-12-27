/** The size of every picture in `public/screens/{light,dark}`, so the page keeps its shape while they load. */
const SIZES = {
  import: [2544, 1448],
  org: [2544, 1554],
  "job-change": [960, 1229],
  home: [2248, 1536],
  goals: [2304, 1572],
  ones: [2544, 1234],
  feedback: [2336, 1470],
  reviews: [2256, 1452],
  ratings: [2304, 1224],
  reports: [2544, 1452],
  "answer-divisions": [876, 1200],
  "answer-team": [876, 720],
  roles: [2384, 1048],
} as const;

/**
 * One picture in the device's theme; only that one is downloaded. `file` is its name in both theme folders,
 * `phoneFile` a closer view for phones.
 */
export function ThemedImage({
  file,
  phoneFile,
  alt,
  ...img
}: { file: string; phoneFile?: string; alt: string } & React.ImgHTMLAttributes<HTMLImageElement>) {
  return (
    <picture>
      {phoneFile && (
        <>
          <source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcSet={`/screens/dark/${phoneFile}`} />
          <source media="(max-width: 600px)" srcSet={`/screens/light/${phoneFile}`} />
        </>
      )}
      <source media="(prefers-color-scheme: dark)" srcSet={`/screens/dark/${file}`} />
      <img src={`/screens/light/${file}`} alt={alt} {...img} />
    </picture>
  );
}

/** One real Fusion screen of the sample company. */
export function Screen({
  name,
  alt,
  ...img
}: { name: keyof typeof SIZES; alt: string } & React.ImgHTMLAttributes<HTMLImageElement>) {
  const [width, height] = SIZES[name];
  return (
    <ThemedImage
      file={`${name}.webp`}
      phoneFile={name === "home" ? "home-phone.webp" : undefined}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      {...img}
    />
  );
}
