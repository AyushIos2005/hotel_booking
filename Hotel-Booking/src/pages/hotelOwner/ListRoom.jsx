import React, { useCallback, useEffect, useState } from 'react'
import Title from '../../components/Title'
import { api, errMsg } from '../../api/api'
import { useLiveEvent } from '../../api/socket'

const ListRoom = () => {

  const [rooms , setRooms] = useState([])

  const fetchRooms = useCallback(async () => {
    try { const { data } = await api.get('/rooms/owner'); setRooms(data.rooms || []) }
    catch (e) { alert(errMsg(e)) }
  }, [])

  useEffect(() => { fetchRooms() }, [fetchRooms])
  useLiveEvent('room:updated', fetchRooms)

  const toggle = async (roomId) => {
    try { await api.post('/rooms/toggle-availability', { roomId }); fetchRooms() }
    catch (e) { alert(errMsg(e)) }
  }


  return (
    <div>
       <Title align='left' font='outfit' title='Room Listings' subTitle='View, edit, or manage all listed rooms.Keep the information up-to-date to provide the best experience for users.' />
       <p className='text-gray-500 mt-8 '>All Rooms</p>

      <div className="w-full max-w-4xl border border-gray-300 rounded-lg overflow-hidden mt-4">
      <div className="max-h-80 overflow-y-auto">
        
      <table className='w-full'>
             <thead className="bg-gray-50 sticky top-0 z-10">
              <tr>
                <th className="py-3 px-4 font-medium text-gray-800">
                  Name
                </th>
                <th className="py-3 px-4 font-medium text-gray-800 max-sm:hidden">
                  Facility
                </th>
                <th className="py-3 px-4 font-medium text-gray-800 text-center">
                  Price / night
                </th>
                <th className="py-3 px-4 font-medium text-gray-800 text-center">
                  Actions
                </th>
              </tr>
            </thead>


            <tbody className='text-sm'>
              {
                rooms.map((item)=>(
                  <tr key={item._id}>
                    <td className='py-3 px-4 text-gray-700 border-t border-gray-300'>
                      {item.roomType}
                    </td>
                    <td className='py-3 px-4 text-gray-700 border-t border-gray-300 max-sm:hidden'>
                      {item.amenities.join(', ')}
                    </td>
                    <td className='py-3 px-4 text-gray-700 border-t border-gray-300'>
                      {item.pricePerNight}
                    </td>
                    <td className='py-3 px-4 border-t border-gray-300 text-sm text-red-500 text-center'>
                      <label className='relative inline-flex items-center cursor-pointer text-gray-900 gap-3'>
                              <input type="checkbox" onChange={() => toggle(item._id)} className='sr-only peer' checked={item.isAvailable}/>

                              <div className='w-12 h-7 bg-slate-300 rounded-full peer peer-checked:bg-blue-600 transition-colors duration-200'>
                                
                              </div>
                              <span className='dot absolute left-1 top-1 w-5 h-5 bg-white rounded-full transition-transform duration-200 ease-in-out peer-checked:translate-x-5'>
                                  
                                </span>
                      </label>
                    </td>
                  </tr>
                ))
              }
            </tbody>
      </table>
      </div>
      
      </div>

    </div>

  )
}

export default ListRoom
