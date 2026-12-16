// The Lie (viewer.md § "Signature moment"): what stands over Lykos once the wedge is open. app.css fades it in after
// the camera arrives. The live region is always there, so a screen reader hears the card when it comes.

export function LieCard({ shown }: { shown: boolean }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-x-0 bottom-[18px] z-4 max-lg:bottom-[60px] flex justify-center"
    >
      {shown && (
        <div
          data-testid="lie-card"
          data-floating
          className="lie-card max-w-[min(560px,calc(100%-180px))] max-sm:max-w-[calc(100%-16px)] max-sm:text-xs border border-hairline bg-glass px-[18px] py-2.5 text-center italic backdrop-blur-[6px]"
        >
          <p className="m-0 text-text">Above, the green Mars the Golds made generations ago.</p>
          <p className="m-0 text-sons">Below, the Reds who are told the surface is still poison.</p>
        </div>
      )}
    </div>
  );
}
