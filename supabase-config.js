/*
  CONFIGURAÇÃO DO SISTEMA
  -----------------------
  1) APP_NAME: nome padrão do produto (cada cliente pode trocar o nome e a logo em Configurações > Empresa).
  2) SUPABASE_CONFIG: cole aqui a URL e a chave "anon public" do seu projeto Supabase
     (Supabase → Project Settings → API). Veja o passo a passo no LEIA-ME.md.
     Enquanto estiver como null, o sistema roda em MODO DEMONSTRAÇÃO: os dados ficam só neste navegador.
*/
window.APP_NAME = 'Acompanha';
window.SUPABASE_CONFIG = {
  url: "https://mmdbgarojqxbyjiyeomq.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1tZGJnYXJvanF4YnlqaXllb21xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3Njg0MTUsImV4cCI6MjExMTM0NDQxNX0.PCwYyKv-v5jH50Ns_wg2uhXuU35UNkBdeZJnFSiG1c0" (pode ficar no site; quem protege os dados são as regras do banco)
};

window.SUPABASE_CONFIG = null;
/* Exemplo:

*/
