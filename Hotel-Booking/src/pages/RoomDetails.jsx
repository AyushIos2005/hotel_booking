import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { assets, facilityIcons, roomCommonData } from "../assets/assets";
import { api, errMsg } from "../api/api";
import { useAuth } from "../context/AuthContext";
import { useSocket, useLiveEvent } from "../api/socket";
import StarRating from "../components/StarRating";

const RoomDetails = () => {
  const { id } = useParams();
  const [room, setRoom] = useState(null);
  const [mainImage, setMainImage] = useState("");
  const navigate = useNavigate();
  const { user } = useAuth();
  const socket = useSocket();
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(1);
  const [isAvailable, setIsAvailable] = useState(null); // null = not checked yet
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/rooms/${id}`);
        setRoom(data.room);
        setMainImage(data.room.images?.[0] || "");
      } catch { setNotFound(true); }
    })();
  }, [id]);

  // live availability: tell the server we're looking at this room
  useEffect(() => {
    if (!socket) return;
    socket.emit("room:watch", id);
    return () => socket.emit("room:unwatch", id);
  }, [socket, id]);

  const recheck = async () => {
    if (!checkIn || !checkOut) return;
    try {
      const { data } = await api.post("/bookings/check-availability", { room: id, checkInDate: checkIn, checkOutDate: checkOut });
      setIsAvailable(data.isAvailable);
    } catch { /* ignore */ }
  };

  useLiveEvent("room:availability", (e) => {
    if (String(e.roomId) !== String(id)) return;
    setMsg({ type: "info", text: "Someone just changed bookings for this room — availability refreshed." });
    recheck();
  });

  const onSubmit = async (e) => {
    e.preventDefault();
    setMsg({ type: "", text: "" });
    setBusy(true);
    try {
      if (!isAvailable) {
        const { data } = await api.post("/bookings/check-availability", { room: id, checkInDate: checkIn, checkOutDate: checkOut });
        setIsAvailable(data.isAvailable);
        setMsg(data.isAvailable
          ? { type: "ok", text: "Room is available! Click Book Now to confirm." }
          : { type: "err", text: "Sorry, the room is not available for these dates." });
        return;
      }
      if (!user) { navigate("/login", { state: { from: `/rooms/${id}` } }); return; }
      await api.post("/bookings/book", { room: id, checkInDate: checkIn, checkOutDate: checkOut, guests: Number(guests), paymentMethod: "Pay At Hotel" });
      navigate("/my-bookings");
      window.scrollTo(0, 0);
    } catch (err) {
      setMsg({ type: "err", text: errMsg(err) });
    } finally { setBusy(false); }
  };


  if (notFound) return <div className="py-40 text-center text-gray-500">Room not found.</div>;
  if (!room) return <div className="py-40 text-center text-gray-400">Loading…</div>;

  return (
    <div className="py-28 md:py-36 px-4 md:px-16 lg:px-24 xl:px-32">

      {/* Title */}
      <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
        <h1 className="text-3xl md:text-4xl font-playfair">
          {room.hotel?.name}
          <span className="font-inter text-sm ml-2">
            ({room.roomType})
          </span>
        </h1>

        <span className="text-xs py-1.5 px-3 text-white bg-orange-500 rounded-full">
          20% OFF
        </span>
      </div>

      {/* Rating */}
      <div className="flex items-center gap-1 mt-2">
        <StarRating />
        <p className="ml-2 text-gray-600">200+ Reviews</p>
      </div>

      {/* Address */}
      <div className="flex items-center gap-1 text-gray-500 mt-2">
        <img src={assets.locationIcon} alt="location-icon" />
        <span>{room.hotel?.address}</span>
      </div>

      {/* Images */}
      <div className="flex flex-col lg:flex-row mt-6 gap-6">
        <div className="lg:w-1/2 w-full">
          <img
            src={mainImage}
            alt="Room"
            className="w-full rounded-xl shadow-lg object-cover"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 lg:w-1/2 w-full">
          {room.images?.map((image, index) => (
            <img
              key={index}
              src={image}
              alt="Room thumbnail"
              onClick={() => setMainImage(image)}
              className={`w-full h-40 rounded-xl shadow-md object-cover cursor-pointer ${
                mainImage === image ? "outline outline-2 outline-orange-500" : ""
              }`}
            />
          ))}
        </div>
      </div>

      {/* Room Highlights */}
      <div className="flex flex-col md:flex-row md:justify-between gap-8 mt-12">

        {/* Amenities */}
        <div>
          <h2 className="text-3xl font-playfair mb-4">
            Experience Luxury Like Never Before
          </h2>

          <div className="flex flex-wrap gap-3">
            {room.amenities?.map((item, index) => (
              <div
                key={index}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100"
              >
                <img
                  src={facilityIcons[item] || assets.defaultIcon}
                  alt={item}
                  className="w-5 h-5"
                />
                <p className="text-sm text-gray-700">{item}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Price */}
        <div className="flex items-center">
          <p className="text-3xl font-semibold text-gray-800">
            ₹{room.pricePerNight}
            <span className="text-sm text-gray-500"> / night</span>
          </p>
        </div>
      </div>

      {/* Checkin checkout form */}
      <form onSubmit={onSubmit} className="flex flex-col md:flex-row items-start md:items-center justify-between bg-white shadow-[0px_0px_20px_rgba(0,0,0,0.15)] p-6 rounded-xl mx-auto mt-16 max-w-6xl">

        <div className="flex flex-col md:flex-row items-start md:items-center gap-4 md:gap-10 text-gray-500">

          <div className="flex flex-col">
            <label className="font-medium">Check-In</label>
            <input type="date" value={checkIn} min={new Date().toISOString().split("T")[0]} onChange={(e) => { setCheckIn(e.target.value); setIsAvailable(null); }} className="rounded border px-3 py-2 mt-1.5 outline-none" required />
          </div>

          <div className="w-px h-10 bg-gray-300/70 max-md:hidden"></div>

          <div className="flex flex-col">
            <label className="font-medium">Check-Out</label>
            <input type="date" value={checkOut} min={checkIn || new Date().toISOString().split("T")[0]} onChange={(e) => { setCheckOut(e.target.value); setIsAvailable(null); }} className="rounded border px-3 py-2 mt-1.5 outline-none" required />
          </div>

          <div className="w-px h-10 bg-gray-300/70 max-md:hidden"></div>

          <div className="flex flex-col">
            <label className="font-medium">Guests</label>
            <input type="number" min={1} max={10} value={guests} onChange={(e) => setGuests(e.target.value)} className="max-w-20 rounded border px-3 py-2 mt-1.5 outline-none" required />
          </div>

        </div>

        <button
          type="submit"
          disabled={busy}
          className="bg-primary disabled:opacity-60 hover:bg-primary-dull active:scale-95 transition-all text-white rounded-md w-full md:w-auto max-md:mt-6 px-24 py-3 md:py-4"
        >
          {isAvailable ? "Book Now" : "Check Availability"}
        </button>
      </form>
      {msg.text && (
        <p className={`max-w-6xl mx-auto mt-3 text-sm ${msg.type === "err" ? "text-red-600" : msg.type === "ok" ? "text-green-600" : "text-blue-600"}`}>{msg.text}</p>
      )}

      {/* Common Specification */}
      <div className="mt-24 space-y-5">
        {roomCommonData.map((spec, index) => (
          <div key={index} className="flex items-start gap-2">
            <img src={spec.icon} alt={spec.title} className="w-6" />
            <div>
              <p>{spec.title}</p>
              <p className="text-gray-500">{spec.description}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Hosted by */}
      <div className="flex flex-col items-start gap-4 mt-16">
        <div className="flex gap-4 items-center">
          <img
            src={room.hotel?.owner?.image || assets.defaultAvatar}
            alt="Host"
            className="h-14 w-14 rounded-full"
          />
          <div>
            <p>Hosted by {room.hotel?.name}</p>
            <div className="flex items-center">
              <StarRating />
              <p className="ml-2">200+ reviews</p>
            </div>
          </div>
        </div>

        <button className="px-6 py-2 rounded text-white bg-primary hover:bg-primary-dull">
          Contact Now
        </button>
      </div>
    </div>
  );
};

export default RoomDetails;
