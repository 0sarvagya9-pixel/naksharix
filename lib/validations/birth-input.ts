import { z } from "zod";
import { coordinateInputNumber } from "@/lib/astrology/birth-coordinates";

export const birthCoordinatesShape = {
  latitude: z.preprocess(coordinateInputNumber, z.number().min(-90).max(90)),
  longitude: z.preprocess(coordinateInputNumber, z.number().min(-180).max(180))
};

export const birthDateInputSchema = z.union([z.date(), z.number(), z.string().trim().min(1)]).pipe(z.coerce.date());
