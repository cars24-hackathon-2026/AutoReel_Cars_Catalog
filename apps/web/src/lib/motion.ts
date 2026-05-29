export const fadeUp = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 8 },
  transition: { duration: 0.22, ease: "easeOut" }
};

export const stagger = {
  animate: {
    transition: {
      staggerChildren: 0.06
    }
  }
};
