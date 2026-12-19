export type VoiceIntent =
  | { type: "start_shift" }
  | { type: "end_shift" }
  | { type: "order_check"; payoutRupees?: number; distanceKm?: number }
  | { type: "today_earnings" }
  | { type: "add_fuel"; amountRupees?: number }
  | { type: "unknown"; transcript: string };

export function parseVoiceCommand(transcript: string): VoiceIntent {
  const low = transcript.toLowerCase().trim();
  const nums = (low.match(/\d+(?:\.\d+)?/g) || []).map(Number);

  // Start shift
  if (
    low.includes("start shift") ||
    low.includes("kaam shuru") ||
    low.includes("काम शुरू") ||
    low.includes("सुरू करा")
  ) {
    return { type: "start_shift" };
  }

  // End shift
  if (
    low.includes("end shift") ||
    low.includes("kaam khatam") ||
    low.includes("काम खत्म") ||
    low.includes("संपवा")
  ) {
    return { type: "end_shift" };
  }

  // Today's earnings
  if (
    low.includes("aaj kitna kamaya") ||
    low.includes("today profit") ||
    low.includes("today earning") ||
    low.includes("आज कितना")
  ) {
    return { type: "today_earnings" };
  }

  // Add fuel expense
  if (low.includes("petrol") || low.includes("fuel") || low.includes("पेट्रोल")) {
    return { type: "add_fuel", amountRupees: nums[0] };
  }

  // Order check (e.g. "order check, 80 rupees, 4 km")
  if (
    low.includes("order") ||
    low.includes("ऑर्डर") ||
    low.includes("rupees") ||
    low.includes("रुपये") ||
    low.includes("km")
  ) {
    return {
      type: "order_check",
      payoutRupees: nums[0],
      distanceKm: nums[1],
    };
  }

  return { type: "unknown", transcript };
}
