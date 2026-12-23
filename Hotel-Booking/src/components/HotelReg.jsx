import React, { useState } from 'react'
import { assets, cities } from '../assets/assets'
import { api, errMsg } from '../api/api'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

const HotelReg = ({ onClose }) => {
  const { refreshUser } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', contact: '', address: '', city: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const onSubmit = async (e) => {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      await api.post('/hotels', form)
      await refreshUser() // role becomes hotelOwner
      onClose?.()
      navigate('/owner')
    } catch (err) { setError(errMsg(err)) }
    finally { setBusy(false) }
  }

  return (
    <div onClick={onClose} className='fixed top-0 bottom-0 left-0 right-0 z-[100] flex items-center justify-center bg-black/70'>
    <form onSubmit={onSubmit} onClick={(e) => e.stopPropagation()} className='flex bg-white rounded-xl max-w-4xl max-md:mx-2'>
        <img src={assets.regImage} alt="reg-image"  className='w-1/2 rounded-xl hidden md:block'/>
        <div className='relative flex flex-col items-center md:w-1/2 p-8 md:p-10'>
            <img src={assets.closeIcon} onClick={onClose} alt="close-icon" className='absolute top-4 right-4 h-4 w-4 cursor-pointer'/>
            <p className='text-2xl font-semibold mt-6'>Register Your Hotel</p>

            <div className='w-full mt-4'>
                <label htmlFor="name" className='font-medium text-gray-500'>Hotel Name</label>
                <input id='name' value={form.name} onChange={set('name')} type="text" placeholder='Type here' className='border border-gray-200 rounded w-full px-3 py-2.5 mt-1 outline-indigo-500 font-light' required/>
            </div>

            <div className='w-full mt-4'>
                <label htmlFor="contact" className='font-medium text-gray-500'>Phone Number</label>
                <input id='contact' value={form.contact} onChange={set('contact')} type="tel" placeholder='Type here' className='border border-gray-200 rounded w-full px-3 py-2.5 mt-1 outline-indigo-500 font-light' required/>
            </div>

            <div className='w-full mt-4'>
                <label htmlFor="address" className='font-medium text-gray-500'>Hotel Address</label>
                <input id='address' value={form.address} onChange={set('address')} type="text" placeholder='Type here' className='border border-gray-200 rounded w-full px-3 py-2.5 mt-1 outline-indigo-500 font-light' required/>
            </div>

            <div className='w-full mt-4 max-w-60 mr-auto'>
                <label htmlFor="city" className='font-medium text-gray-500'>City</label>
                <select id="city" value={form.city} onChange={set('city')} className='border border-gray-200 rounded w-full px-3 py-2.5 mt-1 outline-indigo-500 font-light' required>
                    <option value="">Select City</option>
                    {cities.map((city) =>(
                        <option key={city} value={city}>{city}</option>
                    ))}
                </select>
            </div>

            {error && <p className='text-red-500 text-sm mt-3 mr-auto'>{error} <a href='/partners' className='underline'>Partner With Us</a></p>}

            <button disabled={busy} className='bg-indigo-500 hover:bg-indigo-600 disabled:opacity-60 transition-all text-white mr-auto px-6 py-2 rounded cursor-pointer mt-6'>
                {busy ? 'Registering…' : 'Register'}
            </button>
        </div>
    </form>
    </div>
  )
}

export default HotelReg
