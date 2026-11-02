import React, { useCallback, useEffect, useState } from "react";
import HotelCard from "./HotelCard";
import Title from "./Title";
import { useNavigate } from "react-router-dom";
import { api } from "../api/api";
import { useLiveEvent } from "../api/socket";

const FeaturedDestination = () => {
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);

  const fetchRooms = useCallback(async () => {
    try {
      const { data } = await api.get("/rooms", { params: { limit: 4 } });
      setRooms(data.rooms || []);
    } catch { setRooms([]); }
  }, []);

  useEffect(() => { fetchRooms(); }, [fetchRooms]);
  useLiveEvent("room:created", fetchRooms);
  useLiveEvent("room:updated", fetchRooms);
  useLiveEvent("room:deleted", fetchRooms);

  if (rooms.length === 0) return null;

  return (
    <div className="flex flex-col items-center px-6 md:px-16 lg:px-24 bg-slate-50 py-20">
      <Title title="Featured Hotels" subTitle="Discover our handpicked selection of exceptional properties around the world, offering unparalleled luxury and unforgettable experiences." />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-12 w-full">
        {rooms.map((room, index) => (
          <HotelCard key={room._id} room={room} index={index} />
        ))}
      </div>
      <button
        onClick={() => { navigate("/rooms"); scrollTo(0, 0); }}
        className="my-16 px-4 py-2 text-sm font-medium border border-gray-300 rounded bg-white hover:bg-gray-50 transition-all cursor-pointer"
      >
        View All Hotels
      </button>
    </div>
  );
};

export default FeaturedDestination;
