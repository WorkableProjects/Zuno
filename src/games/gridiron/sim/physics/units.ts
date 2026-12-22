/** Football code uses yards and pounds, physics uses metres and kilograms. This is the only place they meet. */
export const YARD = 0.9144;
export const LB = 0.45359237;
export const INCH = 0.0254;
export const MPH = 0.44704;
export const GRAVITY = 9.81;

/** Fixed step. Never tied to the frame rate. */
export const HZ = 120;
export const DT = 1 / HZ;

export const toMetres = (yards: number) => yards * YARD;
export const toYards = (metres: number) => metres / YARD;
