"use client";

import { useEffect, useState, useRef } from 'react';
import io from 'socket.io-client';
import { Target, Zap, Users, Play, Search, Activity, Phone, Video, PlaySquare, MapPin, Briefcase, FileText } from 'lucide-react';
import jsPDF from 'jspdf';

export default function Dashboard() {
  const [socket, setSocket] = useState(null);
  const [niches, setNiches] = useState('');
  const [cities, setCities] = useState('');
  const [source, setSource] = useState('maps');
  const [leads, setLeads] = useState([]);
  const [status, setStatus] = useState({ message: 'Sistema Operacional', type: 'info' });
  const [visionImage, setVisionImage] = useState(null);
  const [visionStep, setVisionStep] = useState('Standby');
  const [isExtracting, setIsExtracting] = useState(false);

  useEffect(() => {
    const savedLeads = localStorage.getItem('arc_leads');
    if (savedLeads) setLeads(JSON.parse(savedLeads));
    
    const newSocket = io('http://localhost:3001');
    setSocket(newSocket);

    newSocket.on('status', (data) => {
      setStatus(data);
      if (data.message === 'Extração finalizada.') setIsExtracting(false);
    });

    newSocket.on('vision_stream', (data) => {
      setVisionImage(data.image);
      setVisionStep(data.step);
    });

    newSocket.on('lead_extracted', (lead) => {
      setLeads((prev) => {
        const newLeads = [lead, ...prev];
        localStorage.setItem('arc_leads', JSON.stringify(newLeads));
        return newLeads;
      });
    });

    return () => newSocket.close();
  }, []);

  const handleStart = async () => {
    if (!niches || !cities) return alert('Parâmetros incompletos. Insira nicho e cidade.');
    setIsExtracting(true);
    setVisionImage(null);
    setVisionStep('Iniciando...');
    
    const nicheArray = niches.split(',').map(n => n.trim()).filter(n => n);
    const cityArray = cities.split(',').map(c => c.trim()).filter(c => c);
    const queryArray = [];
    nicheArray.forEach(niche => {
      cityArray.forEach(city => {
        queryArray.push(`${niche} em ${city}`);
      });
    });
    
    try {
      const res = await fetch('http://localhost:3001/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queries: queryArray, source })
      });
      const data = await res.json();
      if (data.error) {
        alert(data.error);
        setIsExtracting(false);
      }
    } catch (err) {
      alert('Erro de Conexão com o Motor ARC.');
      setIsExtracting(false);
    }
  };

  const clearData = () => {
    if(confirm('Expurgar todos os dados?')) {
      setLeads([]);
      localStorage.removeItem('arc_leads');
      setVisionImage(null);
      setVisionStep('Standby');
    }
  }

  const generateIndividualPDF = (lead) => {
    const doc = new jsPDF('p', 'mm', 'a4');
    doc.setFillColor(5, 5, 5);
    doc.rect(0, 0, 210, 297, 'F');
    
    doc.setTextColor(200, 200, 200);
    doc.setFontSize(10);
    doc.text('ARC INTELLIGENCE SYSTEMS', 14, 15);
    
    doc.setTextColor(255, 215, 0);
    doc.setFontSize(22);
    doc.text('RELATÓRIO DE PRESENÇA AUDIOVISUAL', 14, 30);
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text(`Empresa: ${lead.name}`, 14, 45);
    doc.setFontSize(12);
    doc.text(`Telefone: ${lead.phone || 'N/A'}`, 14, 55);
    doc.text(`Website: ${lead.website || 'N/A'}`, 14, 62);
    
    doc.setDrawColor(50, 50, 50);
    doc.line(14, 70, 196, 70);

    doc.setFontSize(14);
    doc.text('DIAGNÓSTICO TÉCNICO:', 14, 85);
    
    if (lead.source === 'linkedin') {
      doc.setTextColor(255, 100, 100);
      doc.text('- Lead extraído do LinkedIn. Perfil sem portfólio rico evidente.', 14, 95);
    } else {
      let y = 95;
      if (!lead.hasVideo) { doc.setTextColor(255, 100, 100); doc.text('[ALERTA] Ausência de vídeos nativos no site.', 14, y); y+=10; }
      else { doc.setTextColor(100, 255, 100); doc.text('[OK] Vídeo nativo detectado.', 14, y); y+=10; }
      
      if (!lead.hasYT) { doc.setTextColor(255, 100, 100); doc.text('[ALERTA] Nenhum link ou player do YouTube detectado.', 14, y); y+=10; }
      else { doc.setTextColor(100, 255, 100); doc.text('[OK] Conexão com YouTube detectada.', 14, y); y+=10; }
      
      if (lead.speedMs === -1) { doc.setTextColor(255, 50, 50); doc.text('[CRÍTICO] Site fora do ar. Urgência de reestruturação total.', 14, y); y+=10; }
    }

    doc.setTextColor(255, 215, 0);
    doc.setFontSize(14);
    doc.text('OPORTUNIDADE ARC:', 14, 130);
    doc.setTextColor(200, 200, 200);
    doc.setFontSize(12);
    doc.text('A ausência de material audiovisual corporativo reduz drasticamente', 14, 140);
    doc.text('o engajamento e a conversão de novos clientes. Nossa produtora', 14, 147);
    doc.text('oferece a solução perfeita para modernizar a marca.', 14, 154);

    doc.save(`ARC_Relatorio_${lead.name.replace(/\\s+/g, '_')}.pdf`);
  };

  const getAttackLink = (lead) => {
    let copy = `Olá, tudo bem? Gostaríamos de fazer um primeiro contato. Analisamos a estrutura da ${lead.name} e notamos um potencial enorme para escalarem com uma apresentação audiovisual de alto nível. Podemos bater um papo rápido?`;
    if (lead.speedMs === -1) copy = `Olá! Notamos que o site da ${lead.name} está fora do ar. Queremos ajudar a modernizar a marca de vocês não apenas com um novo site, mas com material audiovisual de ponta. Podemos falar rapidinho?`;
    return `https://wa.me/55${lead.phone}?text=${encodeURIComponent(copy)}`;
  };

  const totalLeads = leads.length;
  const vulnerableLeads = leads.filter(l => l.vulnerable).length;
  const vulnPercent = totalLeads ? Math.round((vulnerableLeads / totalLeads) * 100) : 0;

  return (
    <main className="min-h-screen p-8 font-inter text-gray-200">
      <div className="orb orb-3"></div>
      
      <header className="flex justify-between items-center mb-10">
        <div>
          <h1 className="text-4xl font-montserrat font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">ARC</h1>
          <p className="text-sm text-gray-500 uppercase tracking-widest mt-1">Intelligence & Prospecting</p>
        </div>
        <div className="flex gap-4">
          <button onClick={clearData} className="px-5 py-2 text-sm border border-red-900/50 text-red-400 rounded-lg hover:bg-red-900/20 transition">
            Expurgar Base
          </button>
        </div>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <div className="glass-panel p-6 flex flex-col justify-between border-t-2 border-t-blue-500/50">
          <div className="flex justify-between items-start">
            <p className="text-xs text-gray-400 uppercase tracking-widest font-bold">Leads Capturados</p>
            <Users className="text-blue-400" size={20} />
          </div>
          <p className="text-5xl font-bold font-montserrat mt-4">{totalLeads}</p>
        </div>
        <div className="glass-panel p-6 flex flex-col justify-between border-t-2 border-t-red-500/50">
          <div className="flex justify-between items-start">
            <p className="text-xs text-gray-400 uppercase tracking-widest font-bold">Alvos AV (S/ Vídeo)</p>
            <Target className="text-red-400" size={20} />
          </div>
          <div className="flex items-end gap-2 mt-4">
            <p className="text-5xl font-bold font-montserrat text-red-400">{vulnerableLeads}</p>
            <p className="text-sm text-gray-500 mb-1">({vulnPercent}%)</p>
          </div>
        </div>
        <div className="glass-panel p-6 flex flex-col justify-between border-t-2 border-t-yellow-500/50">
          <div className="flex justify-between items-start">
            <p className="text-xs text-gray-400 uppercase tracking-widest font-bold">Status do Sistema</p>
            <Activity className={isExtracting ? "text-yellow-400 animate-spin" : "text-gray-400"} size={20} />
          </div>
          <p className={`text-sm font-bold mt-4 uppercase tracking-wider ${status.type === 'error' ? 'text-red-400' : 'text-yellow-400'}`}>
            {status.message}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* Painel de Controle */}
        <div className="xl:col-span-4 flex flex-col gap-8">
          <div className="glass-panel p-6">
            <h2 className="text-sm font-montserrat font-bold text-gray-300 uppercase tracking-widest mb-6 flex items-center gap-2">
              <Search size={16} className="text-blue-400" /> Parâmetros de Varredura
            </h2>
            
            <div className="flex bg-black/40 rounded-lg p-1 mb-6 border border-white/5">
              <button 
                onClick={() => setSource('maps')}
                className={`flex-1 py-2 rounded-md text-sm font-bold transition flex items-center justify-center gap-2 ${source === 'maps' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:bg-white/5'}`}
              >
                <MapPin size={16}/> Maps
              </button>
              <button 
                onClick={() => setSource('linkedin')}
                className={`flex-1 py-2 rounded-md text-sm font-bold transition flex items-center justify-center gap-2 ${source === 'linkedin' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:bg-white/5'}`}
              >
                <Briefcase size={16}/> LinkedIn
              </button>
            </div>

            <div className="flex flex-col gap-5 mb-6">
              <div>
                <label className="text-[10px] text-gray-500 uppercase tracking-widest mb-2 block">Cluster (Nichos)</label>
                <input 
                  type="text"
                  className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-blue-500 transition"
                  placeholder="Ex: Produtor, Estúdio, Dentista"
                  value={niches} onChange={(e) => setNiches(e.target.value)} disabled={isExtracting}
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 uppercase tracking-widest mb-2 block">Localização</label>
                <input 
                  type="text"
                  className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-blue-500 transition"
                  placeholder="Ex: São Paulo, NY"
                  value={cities} onChange={(e) => setCities(e.target.value)} disabled={isExtracting}
                />
              </div>
            </div>
            
            <button 
              onClick={handleStart} disabled={isExtracting}
              className={`w-full py-4 rounded-lg font-bold tracking-widest uppercase text-xs flex justify-center items-center gap-2 transition ${isExtracting ? 'bg-white/5 text-gray-500' : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:brightness-125 text-white shadow-[0_0_20px_rgba(37,99,235,0.4)]'}`}
            >
              {isExtracting ? <Activity className="animate-spin" size={16} /> : <Play size={16} />}
              {isExtracting ? 'Varredura Ativa' : 'Executar Protocolo'}
            </button>
          </div>

          <div className="glass-panel p-0 flex-grow flex flex-col min-h-[300px]">
             <div className="p-4 border-b border-white/5">
                <h2 className="text-sm font-montserrat font-bold text-gray-300 uppercase tracking-widest flex items-center gap-2">
                  <Activity size={16} className="text-purple-400" /> Visão Tática (Live)
                </h2>
             </div>
            <div className="flex-grow bg-black/80 flex flex-col items-center justify-center relative">
              {visionImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`data:image/jpeg;base64,${visionImage}`} alt="Live Vision" className="w-full h-full object-cover opacity-60 mix-blend-screen" />
              ) : (
                <div className="text-gray-600 text-xs tracking-widest uppercase flex flex-col items-center gap-3">
                  <Target className="animate-pulse" size={24} /> Conectando Feed...
                </div>
              )}
              <div className="absolute bottom-4 left-4 right-4 bg-black/80 backdrop-blur px-3 py-2 rounded-md text-[10px] font-mono text-purple-300 border border-purple-500/30">
                &gt; {visionStep}
              </div>
            </div>
          </div>
        </div>

        {/* Tabela */}
        <div className="xl:col-span-8 glass-panel p-6 flex flex-col">
          <h2 className="text-sm font-montserrat font-bold text-gray-300 uppercase tracking-widest mb-6 flex items-center gap-2">
            <Target size={16} className="text-red-400" /> Alvos Interceptados
          </h2>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left arc-table">
              <thead>
                <tr className="border-b border-white/10 text-[10px] text-gray-500 uppercase tracking-widest">
                  <th className="py-4 px-4 font-normal">Identificação</th>
                  <th className="py-4 px-4 font-normal text-center">Fonte</th>
                  <th className="py-4 px-4 font-normal text-center">Audiovisual (Site)</th>
                  <th className="py-4 px-4 font-normal text-right">Ação Tática</th>
                </tr>
              </thead>
              <tbody>
                {leads.length === 0 ? (
                  <tr><td colSpan={4} className="py-12 text-center text-gray-600 text-sm">Sem registros na base de dados.</td></tr>
                ) : (
                  leads.map((lead, idx) => (
                    <tr key={idx} className={`border-b border-white/5 ${lead.vulnerable ? 'bg-red-500/5' : ''}`}>
                      <td className="py-4 px-4">
                        <div className="font-bold text-white text-sm">{lead.name}</div>
                        <a href={lead.website} target="_blank" rel="noreferrer" className="text-[11px] text-blue-400 hover:text-blue-300 block truncate max-w-[200px] mt-1">
                          {lead.website || 'N/A'}
                        </a>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span className="text-[10px] uppercase font-bold text-gray-400 bg-white/5 px-2 py-1 rounded">
                          {lead.source}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        {lead.source === 'linkedin' ? (
                          <span className="text-[10px] text-gray-500">INDISPONÍVEL</span>
                        ) : lead.speedMs === -1 ? (
                          <span className="text-[10px] font-bold text-red-500 bg-red-500/10 px-2 py-1 rounded">OFFLINE</span>
                        ) : (
                          <div className="flex justify-center gap-3">
                            <Video size={16} title="Vídeo Nativo" className={lead.hasVideo ? 'text-green-400' : 'text-gray-600'} />
                            <PlaySquare size={16} title="YouTube" className={lead.hasYT ? 'text-green-400' : 'text-gray-600'} />
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => generateIndividualPDF(lead)} className="p-2 bg-white/5 text-gray-400 hover:text-white rounded transition" title="Gerar Relatório Individual">
                            <FileText size={16} />
                          </button>
                          {lead.phone ? (
                            <a href={getAttackLink(lead)} target="_blank" rel="noreferrer" className="flex items-center gap-1 px-3 py-2 rounded text-[11px] font-bold uppercase tracking-wider bg-white/10 hover:bg-green-500/20 hover:text-green-400 transition text-gray-300">
                              <Phone size={14} /> Atacar
                            </a>
                          ) : (
                            <span className="px-3 py-2 text-[11px] text-gray-600 uppercase">S/ Fone</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </main>
  );
}
