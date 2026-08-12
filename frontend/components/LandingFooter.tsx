"use client";

import Link from "next/link";
import { Rocket, Globe, Briefcase, Code, Mail } from "lucide-react";

export default function LandingFooter() {
  const currentYear = new Date().getFullYear();

  const footerLinks = {
    Product: [
      { name: "Features", href: "#" },
      { name: "Integrations", href: "#" },
      { name: "Pricing", href: "#" },
      { name: "Changelog", href: "#" },
    ],
    Company: [
      { name: "About Us", href: "#" },
      { name: "Careers", href: "#" },
      { name: "Privacy Policy", href: "#" },
      { name: "Terms of Service", href: "#" },
    ],
    Resources: [
      { name: "Documentation", href: "#" },
      { name: "Help Center", href: "#" },
      { name: "Community", href: "#" },
      { name: "Blog", href: "#" },
    ],
  };

  return (
    <footer className="bg-[#020203] border-t border-white/5 pt-32 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-16 mb-24">
          {/* Brand */}
          <div className="col-span-2 lg:col-span-2">
            <Link href="/" className="flex items-center space-x-3 mb-8 group">
              <div className="w-10 h-10 bg-white text-black rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-all duration-500">
                <span className="text-xl font-black">I</span>
              </div>
              <span className="text-xl font-black tracking-tighter text-white uppercase">
                Inteli<span className="text-gradient">core</span>
              </span>
            </Link>
            <p className="text-zinc-500 max-w-xs mb-10 text-sm font-medium leading-relaxed opacity-80">
              The definitive operating system for modern enterprise intelligence. 
              Engineering transparency and autonomous growth.
            </p>
            <div className="flex space-x-5">
              {[Globe, Briefcase, Code, Mail].map((Icon, i) => (
                <a
                  key={i}
                  href="#"
                  className="w-11 h-11 rounded-xl border border-white/5 flex items-center justify-center text-zinc-600 hover:text-white hover:border-white/10 hover:bg-white/5 transition-all"
                >
                  <Icon className="w-5 h-5" />
                </a>
              ))}
            </div>
          </div>

          {/* Links */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title} className="col-span-1">
              <h4 className="text-[10px] font-black text-white uppercase tracking-[0.2em] mb-8">
                {title}
              </h4>
              <ul className="space-y-5">
                {links.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="text-zinc-500 hover:text-white text-[11px] font-bold uppercase tracking-wider transition-colors"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom */}
        <div className="pt-12 border-t border-white/5 flex flex-col md:flex-row justify-between items-center space-y-6 md:space-y-0">
          <div className="flex items-center gap-6">
            <p className="text-zinc-600 text-[9px] font-black uppercase tracking-widest">
              © {currentYear} Intelicore Systems Corp.
            </p>
            <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/5">
               <div className="w-1 h-1 rounded-full bg-emerald-500 shadow-[0_0_5px_#10b981]" />
               <span className="text-[8px] text-zinc-500 font-black uppercase tracking-tighter">US-EAST-1</span>
            </div>
          </div>
          <div className="flex items-center space-x-10 text-[9px] font-black uppercase tracking-widest text-zinc-600">
            <a href="#" className="hover:text-white transition-colors">Kernel_v4.0.2</a>
            <a href="#" className="hover:text-white transition-colors">Protocol_Secure</a>
            <a href="#" className="hover:text-white transition-colors">Nodes_Active</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
