'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';

export default function SignInPage() {
  const [showPassword, setShowPassword] = useState(false);
  return <main className="auth-page">
    <div className="auth-orb auth-orb-one" /><div className="auth-orb auth-orb-two" />
    <div className="auth-top"><Link href="/" className="auth-brand"><span className="auth-brand-mark">b</span><span>biz<span>point</span></span></Link><span className="auth-top-note">Business clarity starts here.</span></div>
    <section className="auth-layout">
      <div className="auth-story"><div className="auth-kicker">YOUR BUSINESS, IN FOCUS</div><h1>Make every<br/><span>number count.</span></h1><p>Understand your performance, plan with confidence, and make smarter business decisions — all in one workspace.</p>
        <div className="auth-feature-list"><div><i>01</i><span><b>Know your numbers</b><small>Bring revenue, costs and margins into focus.</small></span></div><div><i>02</i><span><b>Plan what comes next</b><small>Explore scenarios before making a move.</small></span></div><div><i>03</i><span><b>Move with confidence</b><small>Turn business data into clear decisions.</small></span></div></div>
        <div className="auth-story-foot">BUILT FOR BETTER BUSINESS DECISIONS</div>
      </div>
      <div className="auth-card"><div className="auth-card-head"><div className="auth-card-icon"><LockKeyhole size={19}/></div><div className="auth-eyebrow">WELCOME BACK</div><h2>Sign in to BizPoint</h2><p>Enter your details to access your workspace.</p></div>
        <form className="auth-form" onSubmit={e=>e.preventDefault()}>
          <label>Email address<span className="auth-input"><Mail size={16}/><input type="email" placeholder="you@company.com" required /></span></label>
          <label>Password<span className="auth-input"><LockKeyhole size={16}/><input type={showPassword?'text':'password'} placeholder="Enter your password" required/><button type="button" aria-label="Toggle password visibility" onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></label>
          <div className="auth-options"><label className="auth-check"><input type="checkbox"/> Remember me</label><a href="#" onClick={e=>e.preventDefault()}>Forgot password?</a></div>
          <button className="auth-submit" type="submit">Sign in <ArrowRight size={16}/></button>
        </form>
        <div className="auth-switch">New to BizPoint? <Link href="/sign-up">Create an account</Link></div>
        <div className="auth-legal">By continuing, you agree to our <a href="#" onClick={e=>e.preventDefault()}>Terms</a> and <a href="#" onClick={e=>e.preventDefault()}>Privacy Policy</a>.</div>
      </div>
    </section>
    <footer className="auth-footer"><span>© 2026 BizPoint</span><span>Business clarity, built around your numbers.</span></footer>
  </main>;
}
