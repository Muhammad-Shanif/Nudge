import { useEffect, useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

function formatRupees(n) {
  return Math.round(n).toLocaleString("en-IN");
}

export default function GapTicker({ value, label }) {
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, {
    stiffness: 90,
    damping: 20,
    mass: 0.6,
  });
  const rounded = useTransform(spring, (v) => formatRupees(v));
  const firstRun = useRef(true);

  useEffect(() => {
    motionValue.set(value);
    firstRun.current = false;
  }, [value, motionValue]);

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
