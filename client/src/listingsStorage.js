const API_URL = "http://127.0.0.1:8000";

export async function getListings() {
  const response = await fetch(`${API_URL}/api/listings`);
  if (!response.ok) throw new Error("Could not load listings");
  return response.json();
}

export async function createListing(listing) {
  const response = await fetch(`${API_URL}/api/listings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(listing),
  });

  if (!response.ok) throw new Error("Could not create listing");
  return response.json();
}

export async function updateListingStatus(id, status) {
  const response = await fetch(
    `${API_URL}/api/listings/${id}/status`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }
  );

  if (!response.ok) throw new Error("Could not update listing");
  return response.json();
}