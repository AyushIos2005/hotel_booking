import React from "react";
import Title from "../components/Title.jsx";
import { assets } from "../assets/assets.js";
import { useCallback, useEffect, useState } from "react";
import { api, errMsg } from "../api/api";

const MyBooking = () => {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
      try {
        const { data } = await api.get("/bookings/user");
        setBookings(data.bookings || []);
      } catch (e) { setError(errMsg(e)); }
      finally { setLoading(false); }
    }, []);

    useEffect(() => { load(); }, [load]);

    const cancel = async (id) => {
      if (!window.confirm("Cancel this booking?")) return;
      try { await api.patch(`/bookings/${id}/cancel`); load(); }
      catch (e) { alert(errMsg(e)); }
    };


  return (
    <div className="py-28 md:pb-36 md:pt-32 px-4 md:px-16 lg:px-24 xl:px-24">
      <Title
        title="My Bookings"
        subTitle="Easily manage your past, current, and upcoming hotel reservations in one place. Plan your trips seamlessly with just a few clicks"
        align="left"
      />

      {/* TEMP CONTENT (VERY IMPORTANT) */}
      

      {/* Desktop Table Header */}
      <div className="max-w-6xl mt-6 w-full text-gray-800">
        <div className="hidden md:grid md:grid-cols-[3fr_2fr_1fr] border-b border-gray-300 font-medium py-3">
          <div className="w-1/3">Hotels</div>
          <div className="w-1/3">Date & Timings</div>
          <div className="w-1/3">Payment</div>
        </div>

            {loading && <p className="py-10 text-gray-400">Loading…</p>}
            {error && <p className="py-10 text-red-500">{error}</p>}
            {!loading && !error && bookings.length === 0 && <p className="py-10 text-gray-500">No bookings yet.</p>}
            {bookings.filter((b) => b.room && b.hotel).map((booking)=>(
                <div key={booking._id} className="grid grid-cols-1 md:grid-cols-[3fr_2fr_1fr] w-full border-b border-gray-300 py-6 first:border-t">
                    {/* Hotel Details */}
                    <div className="flex flex-col md:flex-row">
                        <img src={booking.room.images?.[0]} alt="hotel-img" className="min-md:w-44 rounded shadow object-cover" />
                        <div className="flex flex-col gap-1.5 max-md:mt-3 min-md:ml-4">
                          <p className="font-playfair text-2xl"> {booking.hotel.name} 
                          <span className="font-inter text-sm">({booking.room.roomType})</span>
                          </p>
                          <div className="flex items-center gap-1 text-sm text-gray-500">
                            <img src={assets.locationIcon} alt="location-icon" />
                            <span>
                              {booking.hotel.address}
                            </span>
                          </div>
                           <div className="flex items-center gap-1 text-sm text-gray-500">
                            <img src={assets.guestsIcon} alt="guests-icon" />
                            <span>
                              Guests : {booking.guests}
                            </span>
                          </div>
                          <p className="text-base">Total : ₹{booking.totalPrice}</p>
                        </div>
                    </div>
                    {/* Date & Timing */}
                    <div className="flex flex-row md:items-center md:gap-12 mt-3 gap-8">
                     <div>
                      <p>Check-In : </p>
                      <p className="text-gray-500 text-sm">
                        {new Date(booking.checkInDate).toDateString()}
                      </p>
                     </div>
                     <div>
                      <p>Check-Out : </p>
                      <p className="text-gray-500 text-sm">
                        {new Date(booking.checkOutDate).toDateString()}
                      </p>
                     </div>

                    </div>
                    {/* Payment Status */}
                    <div className="flex flex-col items-start justify-center pt-3">
                        <div className="flex items-center gap-2">
                            <div className={`h-3 w-3 rounded-full ${booking.isPaid ? "bg-green-500" : "bg-red-500"}`}>

                            </div>
                            <p className={`h-3 w-3 rounded-full ${booking.isPaid ? "text-green-500" : "text-red-500"}`}>
                               
                                  {booking.isPaid ? "Paid" : "Unpaid"}

                            </p>

                        </div>

                        <p className="text-xs text-gray-500 mt-2 capitalize">{booking.status}</p>

                        {booking.status !== "cancelled" && (
                          <button onClick={() => cancel(booking._id)} className="px-4 py-1.5 mt-3 text-xs border border-red-300 text-red-500 rounded-full hover:bg-red-50 transition-all cursor-pointer">
                            Cancel Booking
                          </button>
                        )}

                    </div>
                </div>
            ))}



      </div>
    </div>
  );
};

export default MyBooking;
