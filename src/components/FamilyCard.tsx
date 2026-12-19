import { useState, type PointerEvent } from "react";
import { Rotate3d } from "lucide-react";
import type { Profile, analyse } from "../domain";
import { rupees } from "../format";
import "./family-card.css";

function followLight(e: PointerEvent<HTMLButtonElement>) {
  if (
    e.pointerType === "touch" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  // Measure the stationary button, not the transformed plane under the pointer.
  const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - left) / width;
  const y = (e.clientY - top) / height;
  const style = e.currentTarget.style;
  style.setProperty("--pitch", (0.5 - y) * 24 + "deg");
  style.setProperty("--yaw", (x - 0.5) * 32 + "deg");
  style.setProperty("--glint", 100 * x + "%");
  style.setProperty("--light", 100 * y + "%");
}

export function FamilyCard({
  profile,
  plan,
}: {
  profile: Profile;
  plan: ReturnType<typeof analyse>;
}) {
  const [back, setBack] = useState(false);
  const amount = rupees(profile.cover);
  return (
    <button
      className={back ? "family-pass show-details" : "family-pass"}
      aria-label={
        back
          ? "Flip card to see life cover"
          : "Flip card to see premium details"
      }
      aria-describedby={back ? "premium-side" : "cover-side"}
      onPointerMove={followLight}
      onPointerLeave={(e) => {
        for (const key of ["--pitch", "--yaw", "--glint", "--light"])
          e.currentTarget.style.removeProperty(key);
      }}
      onClick={() => setBack((v) => !v)}
    >
      <span className="perspective">
        <span className="tilt">
          <span className={"foil" + (back ? " turned" : "")}>
            <span id="cover-side" aria-hidden={back} className="face front">
              <span className="brand">
                <img src="/saath.svg" alt="" />
                Saath
              </span>
              <span className="insurance-value">
                <span className="engraved">Life cover</span>
                <strong
                  key={amount}
                  className={amount.length > 10 ? "long" : ""}
                  aria-label={amount}
                >
                  {Array.from(amount, (c, i) => (
                    <span
                      key={i}
                      aria-hidden="true"
                      style={{ animationDelay: i * 32 + "ms" }}
                    >
                      {c}
                    </span>
                  ))}
                </strong>
              </span>
              <span className="engraved family-name">
                {profile.name} family
              </span>
            </span>
            <span
              id="premium-side"
              aria-hidden={!back}
              className="face reverse"
            >
              <span className="engraved">Premium plan · Jan – Dec</span>
              <span className="pass-line">
                Annual premium <b>{rupees(plan.annualPremium)}</b>
              </span>
              <span className="pass-line">
                Opening reserve <b>{rupees(profile.reserve)}</b>
              </span>
              <span className="pass-line">
                Monthly premiums funded{" "}
                <b>{profile.premium ? plan.fundedMonths + " / 12" : "—"}</b>
              </span>
              <span className="pass-line">
                Funding gap{" "}
                <b>{profile.premium ? rupees(plan.totalShortfall) : "—"}</b>
              </span>
            </span>
          </span>
        </span>
      </span>
      <span className="flip">
        <Rotate3d size={17} /> Flip card
      </span>
    </button>
  );
}
