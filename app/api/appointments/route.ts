import { fail, handleApiError } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

/** The legacy payload has no approved profile/availability-slot identity.
 * Keep its URL explicit for old clients, but never invent a booking or bypass
 * the current consultation route's practitioner, fee and conflict checks.
 */
export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) return fail("Unauthenticated", 401);
    return fail("This booking route has been retired. Choose a practitioner and a current availability slot from the consultation directory.", 410, {
      code: "LEGACY_APPOINTMENTS_RETIRED",
      bookingPath: "/astrologers",
      bookingApiPath: "/api/consultation-bookings",
      appointmentCreated: false
    });
  } catch (error) {
    return handleApiError(error);
  }
}
