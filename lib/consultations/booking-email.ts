import "server-only";
import { sendEmail } from "@/lib/email/email-service";
import { formatConsultationSlotTime } from "@/lib/consultations/slot-time";
import { selectCopy, type LocalizedCopy } from "@/lib/i18n-copy";
import type { Locale } from "@/lib/i18n";

const messages = {
  requestedSubject: ["Naksharix consultation request received", "नक्षरिक्स को आपका परामर्श अनुरोध मिला", "Naksharix ko aapki consultation request mili"],
  confirmedSubject: ["Naksharix consultation confirmed", "नक्षरिक्स पर आपके परामर्श की पुष्टि हुई", "Naksharix par aapki consultation confirm ho gayi"],
  greeting: ["Namaste", "नमस्ते", "Namaste"],
  requested: ["Your consultation request has been created. Complete the listed payment flow on Naksharix to confirm the booking.", "आपका परामर्श अनुरोध दर्ज हो गया है। बुकिंग की पुष्टि के लिए नक्षरिक्स पर बताया गया भुगतान पूरा करें।", "Aapki consultation request darj ho gayi hai. Booking confirm karne ke liye Naksharix par dikhaya gaya payment poora karein."],
  confirmed: ["Your consultation booking is confirmed.", "आपके परामर्श की बुकिंग की पुष्टि हो गई है।", "Aapki consultation booking confirm ho gayi hai."],
  astrologer: ["Astrologer", "ज्योतिषी", "Jyotishi"],
  scheduled: ["Scheduled", "निर्धारित समय", "Tay samay"],
  reference: ["Booking reference", "बुकिंग संदर्भ", "Booking reference"],
  privacy: ["For privacy and safety, this email does not include your birth details or private question.", "आपकी गोपनीयता के लिए इस ईमेल में जन्म विवरण या निजी प्रश्न शामिल नहीं है।", "Aapki privacy ke liye is email mein janm ki details ya aapka niji sawaal shamil nahi hai."],
  dashboard: ["Use your Naksharix account dashboard for the latest booking status.", "बुकिंग की मौजूदा स्थिति अपने नक्षरिक्स खाते के डैशबोर्ड पर देखें।", "Booking ka latest status apne Naksharix account ke dashboard par dekhein."]
} satisfies Record<string, LocalizedCopy>;

export async function sendConsultationBookingEmail(input: {
  to: string;
  customerName: string;
  astrologerName: string;
  bookingId: string;
  scheduledAt: Date;
  paymentRequired: boolean;
  locale: Locale;
}) {
  const copy = selectCopy(messages, input.locale);
  const when = formatConsultationSlotTime(input.scheduledAt, input.locale);
  return sendEmail({
    to: input.to,
    idempotencyKey: "consultation-booked-" + input.bookingId,
    subject: input.paymentRequired ? copy.requestedSubject : copy.confirmedSubject,
    text: [
      `${copy.greeting} ${input.customerName},`, "",
      input.paymentRequired ? copy.requested : copy.confirmed,
      `${copy.astrologer}: ${input.astrologerName}`,
      `${copy.scheduled}: ${when} (IST)`,
      `${copy.reference}: ${input.bookingId}`, "", copy.privacy, copy.dashboard
    ].join("\n")
  });
}
