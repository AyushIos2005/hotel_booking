import React, { useState } from 'react'
import Title from '../../components/Title'
import { assets } from '../../assets/assets'
import { api, errMsg } from '../../api/api'

const AddRoom = () => {

    const [images, setImages] = useState({
        1:null,
        2:null,
        3:null,
        4:null,

    })

    const [inputs,setInputs] = useState({
        roomType : '',
       description: '',
       pricePerNight:0,
       amenities:{
        'Free WiFi' : false,
        'Free Breakfast' : false,
        'Room Service' : false,
        'Mountain View' : false,
        'Pool Access' : false,
         
       } 
    })

    const [busy, setBusy] = useState(false)
    const [aiBusy, setAiBusy] = useState(false)
    const [msg, setMsg] = useState({ type: '', text: '' })

    const selectedAmenities = () => Object.keys(inputs.amenities).filter((k) => inputs.amenities[k])

    const generateDescription = async () => {
        if (!inputs.roomType) return setMsg({ type: 'err', text: 'Select a room type first' })
        setAiBusy(true); setMsg({ type: '', text: '' })
        try {
            const { data } = await api.post('/ai/generate-description', {
                roomType: inputs.roomType, amenities: selectedAmenities(), pricePerNight: Number(inputs.pricePerNight),
            })
            setInputs((i) => ({ ...i, description: data.description || '' }))
        } catch (e) { setMsg({ type: 'err', text: errMsg(e) }) }
        finally { setAiBusy(false) }
    }

    const onSubmit = async (e) => {
        e.preventDefault()
        setMsg({ type: '', text: '' })
        if (!inputs.roomType || !(Number(inputs.pricePerNight) > 0) || !Object.values(images).some(Boolean))
            return setMsg({ type: 'err', text: 'Please fill all details and upload at least one image' })
        const fd = new FormData()
        fd.append('roomType', inputs.roomType)
        fd.append('pricePerNight', inputs.pricePerNight)
        fd.append('description', inputs.description)
        fd.append('amenities', JSON.stringify(selectedAmenities()))
        Object.values(images).filter(Boolean).forEach((f) => fd.append('images', f))
        setBusy(true)
        try {
            await api.post('/rooms', fd)
            setMsg({ type: 'ok', text: 'Room added successfully' })
            setInputs({ roomType: '', description: '', pricePerNight: 0, amenities: { 'Free WiFi': false, 'Free Breakfast': false, 'Room Service': false, 'Mountain View': false, 'Pool Access': false } })
            setImages({ 1: null, 2: null, 3: null, 4: null })
        } catch (e) { setMsg({ type: 'err', text: errMsg(e) }) }
        finally { setBusy(false) }
    }

  return (
        <form onSubmit={onSubmit}>
            <Title align='left' font='outfit' title='Add Room' subTitle='Fill in the details carefully and accurate room details, pricing, and amenities, to enhance the user booking experience.'/>
            {/* Upload Area For Image */}

            <p className='text-gray-800 mt-10'>Image</p>

            <div>
                {Object.keys(images).map((key) => (
                    <label htmlFor={`roomImage${key}`} key={key}>
                        <img className='max-h-13 cursor-pointer opacity-80' src={images[key] ? URL.createObjectURL(images[key]) : assets.uploadArea} alt="" />
                        <input type="file" accept='image/*' id={`roomImage${key}`} hidden 
                            onChange={e=> setImages({...images,[key] : e.target.files[0]})}
                        />
                    </label>
                ))}
            </div>
            <div className='w-full flex max-sm:flex-col sm:gap-4 mt-4'>

            <div className='flex-1 max-w-48'>
                <p className='text-gray-800 mt-4 '>Room Type</p>
                <select value={inputs.roomType} onChange={e => setInputs({...inputs,roomType:e.target.value})} 
                 className='boarder opacity-70 border-gray-300 mt-1 rounded p-2 w-full'>
                    <option value="">Select Room Type</option>
                    <option value="Single Bed">Single Bed</option>
                    <option value="Double Bed">Double Bed</option>
                    <option value="Luxury Room">Luxury Room</option>
                    <option value="Family Suite">Family Suite</option>
                    {/* <option value="Single Bed">Single Bed</option> */}
                </select>
            </div>
                <div>
                    <p className='mt-4 text-gray-800'>
                        Price <span className='text-xs'>/night</span>
                    </p>
                    <input type="number" placeholder='0' className='border border-gray-300 mt-1 rounded p-2 w-24' value={inputs.pricePerNight} onChange={e=> setInputs(
                        {...inputs,pricePerNight: e.target.value}
                    )}/>

                </div>
            </div>

            <p className='text-gray-800 mt-4'>Amenities</p>
            <div className='flex flex-col flex-wrap mt-1 text-gray-400 max-w-sm'>
                {Object.keys(inputs.amenities).map((amenity,index)=>(
                        <div key={index}>
                            <input type="checkbox" id={`amenities${index+1}`} checked={inputs.amenities[amenity]} onChange={() => setInputs({...inputs,amenities:{...inputs.amenities, [amenity] : !inputs.amenities[amenity]}})}/>

                            <label htmlFor={`amenities${index+1}`}>{amenity}</label>

                        
                        
                        </div>
                ))}
            </div>

            <p className='text-gray-800 mt-4'>Description <span className='text-xs text-gray-400'>(optional)</span></p>
            <textarea rows={4} value={inputs.description} onChange={e => setInputs({...inputs, description: e.target.value})}
                className='border border-gray-300 rounded p-2 w-full max-w-lg mt-1' placeholder='Describe the room…' />
            <div>
                <button type='button' onClick={generateDescription} disabled={aiBusy}
                    className='text-sm text-blue-600 hover:underline disabled:opacity-60 cursor-pointer'>
                    {aiBusy ? 'Generating…' : '✨ Generate with AI'}
                </button>
            </div>

            {msg.text && <p className={`mt-4 text-sm ${msg.type === 'ok' ? 'text-green-600' : 'text-red-500'}`}>{msg.text}</p>}

            <button disabled={busy} className='bg-primary disabled:opacity-60 text-white px-8 py-2 rounded mt-6 cursor-pointer'>
                {busy ? 'Adding…' : 'Add Room'}
            </button>
        </form>
  )
}

export default AddRoom
