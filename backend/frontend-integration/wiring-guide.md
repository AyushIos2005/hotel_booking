# Frontend wiring

Clerk is **gone** — auth is now our own email-OTP system with httpOnly cookies. Copy these files into the frontend:

| Copy from `frontend-integration/` | To (`Hotel-Booking/src/`) |
|---|---|
| `api.js` | `api/api.js` |
| `socket.jsx` | `api/socket.jsx` |
| `AuthContext.jsx` | `context/AuthContext.jsx` |
| `AuthPages.jsx` | `pages/auth/AuthPages.jsx` |
| `Captcha.jsx`, `OtpInput.jsx` | `components/auth/` |
| `UserMenu.jsx`, `RequireRole.jsx`, `AIChatWidget.jsx` | `components/` |

`.env`: `VITE_API_URL=http://localhost:5000/api`, `VITE_SOCKET_URL=http://localhost:5000` (delete `VITE_CLERK_PUBLISHABLE_KEY`; optionally `npm un @clerk/clerk-react`, `npm i socket.io-client`).

## 1. `main.jsx` — replace ClerkProvider
```jsx
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./api/socket";

createRoot(document.getElementById("root")).render(
  <AuthProvider>
    <SocketProvider>
      <BrowserRouter><App /></BrowserRouter>
    </SocketProvider>
  </AuthProvider>
);
```

## 2. `App.jsx` — auth routes + role guards
```jsx
import { Login, Register, ForgotPassword, ChangePassword } from "./pages/auth/AuthPages";
import RequireRole from "./components/RequireRole";
import AIChatWidget from "./components/AIChatWidget";

<Route path="/login" element={<Login />} />
<Route path="/register" element={<Register />} />
<Route path="/forgot-password" element={<ForgotPassword />} />
<Route path="/change-password" element={<RequireRole><ChangePassword /></RequireRole>} />
<Route path="/my-bookings" element={<RequireRole><MyBooking /></RequireRole>} />
<Route path="/owner" element={<RequireRole roles={["hotelOwner"]}><Layout /></RequireRole>}> …existing children… </Route>
{/* before the closing tag, for non-owner pages: */} <AIChatWidget />
```
If the owner area currently shows `<HotelReg/>` to users who are not owners, keep that logic but use `useAuth().isOwner`,
and call `refreshUser()` after a successful `POST /hotels` (it upgrades the role to `hotelOwner`).

## 3. `components/Navbar.jsx` (Clerk → AuthContext)
```diff
- import { useClerk, useUser, UserButton } from "@clerk/clerk-react";
+ import { useAuth } from "../context/AuthContext";
+ import UserMenu from "./UserMenu";
- const { openSignIn } = useClerk();
- const { user } = useUser();
+ const { user } = useAuth();            // navigate = useNavigate() already exists / add it
- onClick={() => openSignIn()}          // every "Login" button
+ onClick={() => navigate("/login")}
- <UserButton afterSignOutUrl="/"> …<UserButton.MenuItems>…</UserButton.MenuItems></UserButton>   // desktop
+ <UserMenu />
- {user && <UserButton afterSignOutUrl="/" />}                                                     // mobile
+ {user && <UserMenu />}
```
`components/hotelOwner/Navbar.jsx`: replace `<UserButton/>` with `<UserMenu />`.

## 4. Showing/hiding UI by permission
```jsx
const { can, isAdmin } = useAuth();
{can("room:create") && <button>Add room</button>}
```
(The server enforces RBAC regardless — this only hides buttons.)

---

# Data wiring (replace dummy data with API calls)

| Frontend file | Currently | Change to |
|---|---|---|
| `pages/AllRooms.jsx` | `roomsDummyData` | `api.get("/rooms", { params: { city, roomType: selectedRoomTypes.join(","), minPrice, maxPrice, sort } })` → `data.rooms`. Sort map: "Price Low to High"→`price-asc`, "Price High to Low"→`price-desc`, "Newest First"→`newest`. Price range "500 to 1000" → split into min/max |
| `components/FeaturedDestination.jsx` | `roomsDummyData.slice(0,4)` | `api.get("/rooms", { params: { limit: 4 } })` |
| `pages/RoomDetails.jsx` | `roomsDummyData.find` | `api.get(`/rooms/${id}`)` → `data.room`; form: `POST /bookings/check-availability` then `POST /bookings/book` with `{ room: id, checkInDate, checkOutDate, guests, paymentMethod: "Pay At Hotel" }` |
| `components/Hero.jsx` | static form | on submit: `POST /user/store-recent-search { recentSearchedCity }` then `navigate(`/rooms?city=${city}`)`. Optional AI bar: `POST /ai/search { query }` returns `filters` + `rooms` |
| `pages/MyBooking.jsx` | `userBookingsDummyData` | `GET /bookings/user` → `data.bookings` |
| `components/HotelReg.jsx` | not wired | `POST /hotels { name, contact, address, city }` |
| `pages/hotelOwner/AddRoom.jsx` | not wired | `FormData` with `roomType`, `pricePerNight`, `amenities` (JSON string of selected names), `images` ×4 → `POST /rooms`. AI button: `POST /ai/generate-description { roomType, amenities, pricePerNight }` → fill a description textarea |
| `pages/hotelOwner/ListRoom.jsx` | `roomsDummyData` | `GET /rooms/owner`; toggle: `POST /rooms/toggle-availability { roomId }` |
| `pages/hotelOwner/Dashboard.jsx` | `dashboardDummyData` | `GET /bookings/hotel` → `data.dashboardData`; AI card: `GET /ai/owner-insights` |
| `App.jsx` | — | add `<AIChatWidget />` for non-owner pages |

Existing bug in AddRoom.jsx: amenity key is `'Free Wifi'` but `facilityIcons` uses `"Free WiFi"`.
The backend normalises both to `"Free WiFi"`, but fix the key in AddRoom so the checkbox label matches too.

---

# Real-time (Socket.IO)

1. `npm i socket.io-client`, add `VITE_SOCKET_URL=http://localhost:5000`.
2. `main.jsx`: `<AuthProvider><SocketProvider>…` (shown above). The socket uses the same httpOnly cookie as the API.
3. `AIChatWidget.jsx` now streams the AI reply word-by-word over the socket (falls back to HTTP).

## Server → client events
| Event | Who receives | Payload |
|---|---|---|
| `booking:new` | hotel owner only | `{bookingId, roomId, roomType, guestName, guests, checkInDate, checkOutDate, totalPrice}` |
| `booking:cancelled` | hotel owner only | `{bookingId, roomId, guestName}` |
| `room:availability` | anyone who called `room:watch(roomId)` | `{roomId, checkInDate, checkOutDate, booked}` |
| `room:created` / `room:updated` / `room:deleted` | everyone | `{roomId, ...}` — refetch the room list |
| `chat:chunk` / `chat:done` / `chat:error` | the chatting socket | reply to `chat:send` |

## Owner Dashboard — live bookings (`pages/hotelOwner/Dashboard.jsx`)
```jsx
import { useLiveEvent } from "../../api/socket";

useLiveEvent("booking:new", (b) => {
  setDashboardData((d) => ({
    ...d,
    totalBookings: d.totalBookings + 1,
    totalRevenue: d.totalRevenue + b.totalPrice,
    // re-fetch GET /bookings/hotel here if you want the full table row (populated room/user)
  }));
  // toast / alert: `${b.guestName} booked ${b.roomType}`
});
useLiveEvent("booking:cancelled", () => { /* re-fetch GET /bookings/hotel */ });
```
(Dashboard currently uses `const [dashboardData] = useState(...)`; change to `[dashboardData, setDashboardData]`.)

## Room Details — live availability (`pages/RoomDetails.jsx`)
```jsx
import { useSocket, useLiveEvent } from "../api/socket";

const socket = useSocket();
useEffect(() => {
  if (!socket) return;
  socket.emit("room:watch", id);
  return () => socket.emit("room:unwatch", id);
}, [socket, id]);

useLiveEvent("room:availability", (e) => {
  if (e.roomId !== id) return;
  setLiveNotice("Someone just changed bookings for this room — re-check your dates.");
  // if the user already picked dates, call POST /bookings/check-availability again
});
```

## Room list / Featured — live updates (`AllRooms.jsx`, `FeaturedDestination.jsx`)
```jsx
useLiveEvent("room:created", fetchRooms);
useLiveEvent("room:updated", fetchRooms);
useLiveEvent("room:deleted", fetchRooms);
```
