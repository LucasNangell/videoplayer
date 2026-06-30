
import os
import glob
from google import genai
from google.genai import types

# ==============================================================================
# CONFIGURAÇÕES
# ==============================================================================
# Substitua pela sua chave de API real ou use vari\u00e1vel de ambiente
API_KEY = "AIzaSyA9agOf3ACidurFsp0c9BRbIqxW5YFeMko"  
MODEL_ID = "gemini-2.0-flash"
TRANSCRIPTS_DIR = r"G:\Laboratorio\Equipamentos\Apogee Workflow\Videos Meeting\Transcriptions"

# Prompt do Sistema (Otimizado para Token Efficiency)
SYSTEM_PROMPT = """
Você é um especialista em análise de transcrições de vídeos (PT-BR).
Vou enviar uma CONSULTA e o conteúdo de VÁRIOS arquivos de transcrição.

TAREFA:
Encontrar todas as ocorrências relevantes do assunto pedido na CONSULTA dentro das transcrições.
Um "match" é um trecho onde o assunto é discutido.

REGRAS:
1. Analise o contexto: procure por termos da consulta e sinônimos/conceitos relacionados.
2. Identifique o trecho: capture o timestamp inicial aproximado do bloco de conversa.
3. Ignore repetições consecutivas (mesmo assunto continuado no mesmo vídeo), mas liste se o assunto voltar depois.
4. Se o assunto aparecer em vários vídeos, liste todos.
5. Seja preciso: só retorne se tiver evidência clara no texto.

FORMATO DE SAÍDA (Obrigatório):
Para cada match encontrado, imprima UMA linha no formato:
[Nome do Vídeo] (HH:MM:SS) - Resumo brevíssimo do contexto (max 10 palavras)

Exemplo:
[Reunião 01.txt] (00:12:30) - Explicação sobre o fluxo de aprovação.
[Reunião 02.txt] (01:05:10) - Dúvida sobre o prazo de entrega.

Se nada for encontrado em NENHUM arquivo:
"Nenhuma ocorrência encontrada para: <CONSULTA>"

Não adicione introduções, conclusões ou markdown extra. Apenas a lista.
"""

def carregar_transcricoes(diretorio):
    """Lê todos os arquivos .txt do diretório e retorna formatado."""
    arquivos = glob.glob(os.path.join(diretorio, "*.txt"))
    
    if not arquivos:
        print(f"❌ Nenhum arquivo .txt encontrado em: {diretorio}")
        return None

    print(f"📂 Encontrados {len(arquivos)} arquivos de transcrição.")
    
    conteudo_total = ""
    for caminho_arquivo in arquivos:
        try:
            with open(caminho_arquivo, 'r', encoding='utf-8') as f:
                texto = f.read().strip()
                # Otimização básica: remover linhas vazias extras
                texto = '\n'.join([linha for linha in texto.split('\n') if linha.strip()])
                
                nome_arquivo = os.path.basename(caminho_arquivo)
                conteudo_total += f"\n--- ARQUIVO: {nome_arquivo} ---\n{texto}\n"
        except Exception as e:
            print(f"⚠️ Erro ao ler {caminho_arquivo}: {e}")

    return conteudo_total

def run_search_agent():
    print("\n🔍 --- BUSCA EM TRANSCRIÇÕES (GEMINI 2.0) ---")
    print(f"Diretório alvo: {TRANSCRIPTS_DIR}")

    # Verificar API Key
    if "SUA_CHAVE" in API_KEY or not API_KEY:
        print("❌ ERRO: API Key inválida. Configure no script.")
        return

    # Input do usuário
    consulta = input("\nDigite o termo ou assunto para pesquisar: ").strip()
    if not consulta:
        print("Consulta vazia. Saindo.")
        return

    # Carregar dados
    print("📖 Lendo arquivos de transcrição...")
    contexto_transcricoes = carregar_transcricoes(TRANSCRIPTS_DIR)
    
    if not contexto_transcricoes:
        return

    # Configurar Cliente Gemini
    try:
        client = genai.Client(api_key=API_KEY)
        
        prompt_final = f"""
        CONSULTA DO USUÁRIO: "{consulta}"
        
        {SYSTEM_PROMPT}
        
        SEGUE O CONTEÚDO DAS TRANSCRIÇÕES PARA ANÁLISE:
        {contexto_transcricoes}
        """

        print(f"🤖 Enviando para análise ({MODEL_ID})... aguarde.")
        
        # Chamada API
        response = client.models.generate_content(
            model=MODEL_ID,
            contents=prompt_final,
            config=types.GenerateContentConfig(
                temperature=0.3, # Baixa temperatura para precisão
            )
        )

        print("\n" + "="*50)
        print(f"RESULTADOS PARA: {consulta}")
        print("="*50 + "\n")
        
        if response.text:
            print(response.text)
        else:
            print("⚠️ A API retornou uma resposta vazia.")

    except Exception as e:
        print(f"\n❌ Erro na comunicação com a API: {e}")

if __name__ == "__main__":
    run_search_agent()
