import { Montserrat, Inter } from "next/font/google";
import "./globals.css";

const montserrat = Montserrat({ 
  subsets: ["latin"], 
  weight: ['400', '500', '700'],
  variable: '--font-montserrat'
});

const inter = Inter({ 
  subsets: ["latin"],
  variable: '--font-inter'
});

export const metadata = {
  title: "Chimera Labs | Auditoria e Inteligência",
  description: "Plataforma de inteligência comercial e auditoria de vulnerabilidade digital.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body className={`${montserrat.variable} ${inter.variable} font-inter text-white`}>
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
        {children}
      </body>
    </html>
  );
}
