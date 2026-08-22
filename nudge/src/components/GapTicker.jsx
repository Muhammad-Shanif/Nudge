import { useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { inr } from "../lib/sip";

/* The rupee gap, sprung rather than snapped. The number moving under
   the slider is the whole argument of this card — a static figure
   reads as a result, a moving one reads as a consequence. */
export default function GapTicker({ value, label }) {
  const mv = useMotionValue(0);
  const spring = useSpring(mv, { stiffness: 90, damping: 20, mass: 0.6 });
  const rounded = useTransform(spring, (v) => inr(v));

  useEffect(() => {
    mv.set(value);
  }, [value, mv]);

  return (
    <div>
      <div className="label">{label}</div>
      <div className="amount">
        <span className="rupee">₹</span>
        <motion.span>{rounded}</motion.span>
      </div>
    </div>
  );
}
