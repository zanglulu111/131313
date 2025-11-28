// This file is disabled as per user request to use direct client-side calls.
// To re-enable server-side proxying, restore the previous code.
export default function handler(req, res) {
  res.status(200).json({ message: "API route disabled. Using client-side SDK." });
}
