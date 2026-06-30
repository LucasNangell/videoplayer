import os
import re
import datetime
from google import genai
from google.genai import types
from fpdf import FPDF

# ==============================================================================
# CONFIGURAÇÕES
# ==============================================================================
API_KEY = "AIzaSyA9agOf3ACidurFsp0c9BRbIqxW5YFeMko" 
MODEL_ID = "gemini-2.0-flash"

# Cores (RGB)
COLOR_PRIMARY = (0, 80, 47)       # Verde Câmara
COLOR_SECONDARY = (80, 80, 80)    # Cinza Escuro
COLOR_TEXT = (20, 20, 20)         # Preto Quase Puro

SYSTEM_PROMPT = """
Você atuará como analista de editais e estruturador de conteúdo programático. Vou anexar um edital em PDF e sua tarefa é ler o PDF inteiro, localizar a seção de conteúdo programático / conhecimentos / disciplinas referente ao cargo informado e verticalizar o conteúdo, organizando-o exatamente assim:

Conhecimentos Gerais

Matérias (disciplinas)

Tópicos (cada tópico isolado, em item próprio)

Subtópicos (quando existirem subitens, eles devem ficar como subtópicos do tópico correspondente)

Cargo pretendido (preencher pelo usuário antes de enviar)

CARGO_PRETENDIDO: "<<{topic}>>"

Regras obrigatórias de extração e qualidade

Extraia somente o que estiver no edital para o cargo escolhido. Não invente matérias, não complete lacunas com “conteúdo típico” e não faça suposições.

Preserve a redação original do edital (nomes de blocos, matérias, tópicos e subitens), mantendo a ordem natural em que aparecem.

Matérias devem ser mantidas exatamente como no edital (não renomeie, não una, não reorganize, não “padronize”).

Estruturação:

Cada matéria vira um objeto.

Cada tópico vira um item em "topicos".

Se um tópico tiver subitens (ex.: 1.1, 1.2, a), b), i), ii) etc.), eles devem virar "subtopicos" dentro do tópico correspondente, preservando a ordem e a redação.

Se o edital separar explicitamente em Conhecimentos Gerais e Conhecimentos Específicos, respeite essa separação.

Se não houver separação aplicável para o cargo, coloque tudo em "conhecimentos_especificos" e retorne "conhecimentos_gerais": [].

Se o conteúdo vier em lista do tipo “A, B e C”, quebre em itens separados somente quando for claramente uma lista; caso contrário, mantenha como está.

Faça uma revisão final para garantir:

ordem preservada;

nada fora do cargo escolhido;

nenhuma matéria sem tópicos.

Saída estrita: responda somente com um JSON válido (sem markdown, sem explicações, sem texto antes/depois).

Use aspas duplas em todas as chaves/strings

Não use comentários

Não use trailing commas

Use arrays para listas

Esquema JSON obrigatório (use exatamente estas chaves; não adicione outras)

{
"cargo": "",
"conteudo_programatico": {
"conhecimentos_gerais": [
{
"materia": "",
"topicos": [
{
"topico": "",
"subtopicos": [""]
}
]
}
],
"conhecimentos_especificos": [
{
"materia": "",
"topicos": [
{
"topico": "",
"subtopicos": [""]
}
]
}
]
}
}

Regras de preenchimento do JSON

Preencha "cargo" com o valor de CARGO_PRETENDIDO.

Se não houver Conhecimentos Gerais no edital para o cargo: "conhecimentos_gerais": [].

Se não houver Conhecimentos Específicos no edital para o cargo: "conhecimentos_especificos": [].

Se o cargo não for encontrado no PDF: retorne "conhecimentos_gerais": [] e "conhecimentos_especificos": [] (JSON ainda válido).
"""

# ==============================================================================
# EXECUÇÃO PRINCIPAL
# ==============================================================================
def run_research_agent(topic=None, pdf_path=None):
    print("--- 🏛️ Gemini Pro: Verticalizador de conteúdo ---")
    
    if "SUA_CHAVE" in API_KEY:
        print("❌ ERRO: Configure sua API Key no código!")
        return

    # 1. Coleta de dados
    if topic is None:
        topic = input("\nDigite o cargo pretendido: ")
    
    if pdf_path is None:
        pdf_path = input("Digite o caminho do arquivo PDF (ex: edital.pdf): ")

    if not os.path.exists(pdf_path):
        print(f"❌ ERRO: O arquivo '{pdf_path}' não foi encontrado.")
        return

    client = genai.Client(api_key=API_KEY)

    try:
        print(f"\n[1/3] Fazendo upload do edital: {pdf_path}...")
        
        # CORREÇÃO AQUI: use 'file='
        file_upload = client.files.upload(file=pdf_path)

        print(f"[2/3] Analisando cargo: '{topic}'...")

        response = client.models.generate_content(
            model=MODEL_ID,
            contents=[
                file_upload, 
                f"Analise o edital anexo e extraia o conteúdo para o cargo: {topic}. \n\n{SYSTEM_PROMPT}"
            ]
        )

        if response.text:
            print("\n--- JSON GERADO ---")
            print(response.text)
            return response.text
            
    except Exception as e:
        print(f"\n❌ Erro ao processar: {e}")
        print("Dica: Verifique se o arquivo PDF não está aberto em outro programa.")
            
    except Exception as e:
        print(f"\n❌ Erro: {e}")

if __name__ == "__main__":
    run_research_agent()