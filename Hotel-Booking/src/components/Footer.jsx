import React from 'react'
import { Link } from 'react-router-dom'
import { assets } from '../assets/assets'
import NewsletterForm from './NewsletterForm'

const Footer = () => {
  return (
    
    <div className='bg-[#F6F9FC] text-gray-500/80 pt-8 px-6 md:px-16 lg:px-24 xl:px-32'>
            <div className='flex flex-wrap justify-between gap-12 md:gap-6'>
                <div className='max-w-80'>
                    <img src={assets.logo} alt="logo" className='mb-4 h-8 md:h-9 invert opacity-80' />
                    <p className='text-sm'>
                        Discover the world's most extraordinary places to stay,from boutique hotels to luxury villas and private islands.
                    </p>
                    <div className='flex items-center gap-3 mt-4'>
                        {/* Instagram */}
                        <img src={assets.instagramIcon} alt="instagram-icon" className='w-6'/>

                        {/* Facebook */}
                        <img src={assets.facebookIcon} alt="facebook-icon" className='w-6'/>
                        {/* Twitter */}
                          <img src={assets.twitterIcon} alt="twitter-icon" className='w-6'/>
                  
                        {/* LinkedIn */}
                          <img src={assets.linkendinIcon} alt="linkedin-icon" className='w-6'/>
                        </div>
                </div>

                <div>
                    <p className= 'font-playfair text-lg text-gray-800'>COMPANY</p>
                    <ul className='mt-3 flex flex-col gap-2 text-sm'>
                        <li><Link to="/about">About Us</Link></li>
                        <li><Link to="/careers">Careers</Link></li>
                        <li><Link to="/press">Press & Media</Link></li>
                        <li><Link to="/blog">Travel Blog</Link></li>
                        <li><Link to="/partners">Partner With Us</Link></li>
                    </ul>
                </div>

                <div>
                    <p className='font-playfair text-lg text-gray-800'>SUPPORT</p>
                    <ul className='mt-3 flex flex-col gap-2 text-sm'>
                        <li><Link to="/help">Help Center</Link></li>
                        <li><Link to="/faqs">FAQs</Link></li>
                        <li><Link to="/safety">Safety Information</Link></li>
                        <li><Link to="/cancellation-policy">Cancellation & Refunds</Link></li>
                        <li><Link to="/contact">Contact Us</Link></li>
                        <li><Link to="/accessibility">Accessibility</Link></li>
                    </ul>
                </div>

                <div className='max-w-80'>
                    <p className='font-playfair text-lg text-gray-800'>STAY UPDATED</p>
                    <p className='mt-3 text-sm'>
                        Subscribe to our newsletter for inspiration and special offers.
                    </p>
                    <NewsletterForm />
                </div>
            </div>
            <hr className='border-gray-300 mt-8' />
            <div className='flex flex-col md:flex-row gap-2 items-center justify-between py-5'>
                <p>© {new Date().getFullYear()} VGI|QuickStay. All rights reserved.</p>
                <ul className='flex items-center gap-4 flex-wrap'>
                        <li><Link to="/privacy">Privacy</Link></li>
                        <li><Link to="/terms">Terms</Link></li>
                        <li><Link to="/cookies">Cookies</Link></li>
                        <li><Link to="/sitemap">Sitemap</Link></li>
                    </ul>
            </div>
        </div>
  )
}

export default Footer
