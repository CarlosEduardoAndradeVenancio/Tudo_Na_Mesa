#!/usr/bin/env python3
"""Gera docs/arquitetura/diagrams/sequencia.drawio (uma página por fluxo).

Diagramas de sequência básicos, em preto e branco, para abrir e editar no
https://app.diagrams.net (Arquivo > Abrir de > Dispositivo). Os fluxos seguem
backend/src/routes.php e os handlers de cada módulo.

Uso: python3 scripts/gerar-sequencias-drawio.py
"""
from pathlib import Path
from xml.sax.saxutils import escape

SAIDA = Path(__file__).resolve().parent.parent / 'docs/arquitetura/diagrams/sequencia.drawio'

LARGURA, ALTURA_CAB, ESPACO, LINHA, X0, Y0 = 130, 50, 190, 38, 40, 40
FONTE = 'fontColor=#000000;fontFamily=Helvetica;fontSize=12;'
PRETO = 'strokeColor=#000000;' + FONTE

# Cada fluxo: participantes (chave, rótulo, é_ator) e passos.
# Passos: ('msg', de, para, texto) | ('ret', de, para, texto) | ('auto', quem, texto)
#         ('alt', [(guarda, [passos]), ...]) | ('loop', guarda, [passos]) | ('nota', quem, texto)
FLUXOS = [
    ('Login', [('F', 'Funcionário', True), ('T', 'Tela de login', False),
               ('R', 'Roteador', False), ('A', 'Módulo autenticacao', False), ('DB', 'Banco de dados', False)], [
        ('msg', 'F', 'T', 'informa CPF e senha'),
        ('msg', 'T', 'R', 'POST /api/autenticacao/login'),
        ('msg', 'R', 'A', 'autenticacao_login()'),
        ('auto', 'A', 'normaliza e valida o CPF'),
        ('msg', 'A', 'DB', 'SELECT funcionário pelo CPF'),
        ('ret', 'DB', 'A', 'funcionário (hash da senha)'),
        ('alt', [
            ('[CPF ou senha inválidos]', [('ret', 'A', 'T', '401 "CPF ou senha inválidos."')]),
            ('[senha confere]', [
                ('auto', 'A', 'grava id_funcionario na sessão'),
                ('ret', 'A', 'T', '200 nome e funções'),
                ('ret', 'T', 'F', 'abre a tela inicial'),
            ]),
        ]),
    ]),
    ('Abrir comanda', [('G', 'Garçom / Caixa', True), ('T', 'Tela comandas', False),
                       ('R', 'Roteador', False), ('C', 'Módulo comandas', False), ('DB', 'Banco de dados', False)], [
        ('msg', 'G', 'T', 'informa cliente, número e mesa'),
        ('msg', 'T', 'R', 'POST /api/comandas'),
        ('auto', 'R', 'confere sessão e função'),
        ('msg', 'R', 'C', 'comandas_abrir()'),
        ('msg', 'C', 'DB', 'BEGIN; SELECT mesa FOR UPDATE'),
        ('msg', 'C', 'DB', 'SELECT reservas próximas da mesa'),
        ('alt', [
            ('[mesa reservada (RN07)]', [
                ('ret', 'C', 'T', '409 mesa_reservada'),
                ('msg', 'G', 'T', 'confirma que são as pessoas da reserva'),
                ('msg', 'T', 'R', 'POST /api/comandas (da_reserva: true)'),
            ]),
            ('[mesa livre]', [
                ('msg', 'C', 'DB', 'INSERT comandas; COMMIT'),
                ('ret', 'C', 'T', '201 comanda aberta'),
            ]),
        ]),
    ]),
    ('Registrar pedido', [('G', 'Garçom', True), ('T', 'Tela pedidos', False), ('R', 'Roteador', False),
                          ('P', 'Módulo pedidos', False), ('DB', 'Banco de dados', False), ('K', 'Tela cozinha', False)], [
        ('msg', 'G', 'T', 'escolhe itens, adicionais e observação'),
        ('msg', 'T', 'R', 'POST /api/comandas/{id}/pedidos'),
        ('auto', 'R', 'confere sessão e função'),
        ('msg', 'R', 'P', 'pedidos_anotar()'),
        ('msg', 'P', 'DB', 'BEGIN; SELECT comanda FOR UPDATE'),
        ('alt', [
            ('[comanda não está aberta]', [('ret', 'P', 'T', '409 {"erro": "..."}')]),
            ('[comanda aberta]', [
                ('msg', 'P', 'DB', 'SELECT preços atuais dos itens'),
                ('auto', 'P', 'valida itens (RN09)'),
                ('msg', 'P', 'DB', 'INSERT pedido e itens (preço copiado, RN03); COMMIT'),
                ('ret', 'P', 'T', '201 pedido pendente'),
            ]),
        ]),
        ('loop', '[a cada 3 s]', [
            ('msg', 'K', 'R', 'GET /api/cozinha/fila'),
            ('ret', 'R', 'K', 'pedidos por ordem de chegada'),
        ]),
    ]),
    ('Atualizar status na cozinha', [('K', 'Cozinha', True), ('T', 'Tela cozinha', False), ('R', 'Roteador', False),
                                     ('Z', 'Módulo cozinha', False), ('DB', 'Banco de dados', False)], [
        ('msg', 'K', 'T', 'avança o pedido'),
        ('msg', 'T', 'R', 'PUT /api/cozinha/pedidos/{id}/status'),
        ('auto', 'R', 'confere sessão e função'),
        ('msg', 'R', 'Z', 'cozinha_mudar_status()'),
        ('msg', 'Z', 'DB', 'BEGIN; SELECT pedido FOR UPDATE'),
        ('auto', 'Z', 'confere o próximo status'),
        ('alt', [
            ('[fora da ordem pendente > em preparo > pronto > entregue]', [
                ('ret', 'Z', 'T', '409 {"erro": "..."}')]),
            ('[próximo status]', [
                ('msg', 'Z', 'DB', 'UPDATE pedidos SET status; COMMIT'),
                ('ret', 'Z', 'T', '200 novo status'),
            ]),
        ]),
    ]),
    ('Fechar a conta', [('C', 'Caixa', True), ('T', 'Tela pagamentos', False), ('R', 'Roteador', False),
                        ('PG', 'Módulo pagamentos', False), ('DB', 'Banco de dados', False)], [
        ('msg', 'C', 'T', 'escolhe a comanda'),
        ('msg', 'T', 'R', 'GET /api/comandas/{id}/pagamento'),
        ('ret', 'R', 'T', 'itens consumidos e total'),
        ('msg', 'C', 'T', 'escolhe a forma e confirma o total'),
        ('msg', 'T', 'R', 'POST /api/comandas/{id}/pagamento'),
        ('msg', 'R', 'PG', 'pagamentos_fechar_comanda()'),
        ('msg', 'PG', 'DB', 'BEGIN; SELECT comanda FOR UPDATE'),
        ('msg', 'PG', 'DB', 'SELECT pedidos não entregues e SUM dos itens'),
        ('alt', [
            ('[comanda fechada, pedido não entregue ou total diferente]', [
                ('ret', 'PG', 'T', '409 {"erro": "..."}')]),
            ('[tudo certo]', [
                ('msg', 'PG', 'DB', 'INSERT pagamentos'),
                ('msg', 'PG', 'DB', "UPDATE comandas SET status = 'encerrada'; COMMIT"),
                ('ret', 'PG', 'T', '201 pagamento registrado'),
            ]),
        ]),
        ('nota', 'DB', 'a mesa volta a aparecer livre'),
    ]),
    ('Reservar mesa', [('C', 'Caixa', True), ('T', 'Tela mesas', False), ('R', 'Roteador', False),
                       ('RS', 'Módulo reservas', False), ('DB', 'Banco de dados', False)], [
        ('msg', 'C', 'T', 'informa cliente, mesas, horário e pessoas'),
        ('msg', 'T', 'R', 'POST /api/reservas'),
        ('auto', 'R', 'confere sessão e função'),
        ('msg', 'R', 'RS', 'reservas_registrar()'),
        ('auto', 'RS', 'valida dados e horário'),
        ('msg', 'RS', 'DB', 'BEGIN; SELECT mesas FOR UPDATE'),
        ('msg', 'RS', 'DB', 'SELECT reservas com horário sobreposto (RN05)'),
        ('alt', [
            ('[mesa já reservada no horário]', [('ret', 'RS', 'T', '409 {"erro": "..."}')]),
            ('[mesas disponíveis]', [
                ('msg', 'RS', 'DB', 'INSERT reservas e reserva_mesas; COMMIT'),
                ('ret', 'RS', 'T', '201 reserva registrada'),
                ('ret', 'T', 'C', 'mostra a reserva na mesa'),
            ]),
        ]),
    ]),
]


class Pagina:
    def __init__(self, participantes):
        self.celulas = []
        self.n = 2
        self.x = {p[0]: X0 + i * ESPACO + LARGURA / 2 for i, p in enumerate(participantes)}
        self.esq = X0 - 20
        self.dir = X0 + (len(participantes) - 1) * ESPACO + LARGURA + 20
        self.y = Y0 + ALTURA_CAB + 50

    def id(self):
        self.n += 1
        return f'c{self.n}'

    def caixa(self, texto, x, y, w, h, estilo):
        self.celulas.append(
            f'<mxCell id="{self.id()}" value="{escape(texto, {chr(34): "&quot;"})}" style="{estilo}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')

    def linha(self, texto, x1, y1, x2, y2, estilo, pontos=()):
        pts = ''.join(f'<mxPoint x="{px}" y="{py}"/>' for px, py in pontos)
        pts = f'<Array as="points">{pts}</Array>' if pts else ''
        self.celulas.append(
            f'<mxCell id="{self.id()}" value="{escape(texto, {chr(34): "&quot;"})}" style="{estilo}" edge="1" parent="1">'
            f'<mxGeometry relative="1" as="geometry"><mxPoint x="{x1}" y="{y1}" as="sourcePoint"/>'
            f'<mxPoint x="{x2}" y="{y2}" as="targetPoint"/>{pts}</mxGeometry></mxCell>')

    def passos(self, lista):
        for p in lista:
            tipo = p[0]
            if tipo in ('msg', 'ret'):
                _, de, para, texto = p
                tracejado = 'dashed=1;endArrow=open;' if tipo == 'ret' else 'endArrow=block;endFill=1;'
                self.linha(texto, self.x[de], self.y, self.x[para], self.y,
                           f'html=1;verticalAlign=bottom;labelBackgroundColor=#FFFFFF;{tracejado}{PRETO}')
                self.y += LINHA
            elif tipo == 'auto':
                _, quem, texto = p
                x = self.x[quem]
                self.linha('', x, self.y, x, self.y + 18, f'html=1;endArrow=block;endFill=1;{PRETO}',
                           [(x + 40, self.y), (x + 40, self.y + 18)])
                self.caixa(texto, x + 46, self.y - 8, 170, 34,
                           f'text;html=1;align=left;verticalAlign=middle;labelBackgroundColor=#FFFFFF;{FONTE}')
                self.y += LINHA + 14
            elif tipo == 'nota':
                _, quem, texto = p
                self.caixa(texto, self.x[quem] - 80, self.y, 160, 40,
                           f'shape=note;size=12;whiteSpace=wrap;html=1;fillColor=#FFFFFF;{PRETO}')
                self.y += 60
            elif tipo in ('alt', 'loop'):
                operandos = p[1] if tipo == 'alt' else [(p[1], p[2])]
                topo = self.y - 14
                separadores = []
                for i, (guarda, sub) in enumerate(operandos):
                    if i:
                        separadores.append(self.y - 10)
                    self.caixa(guarda, self.esq + 60, self.y - 10, 400, 20,
                               f'text;html=1;align=left;verticalAlign=middle;{FONTE}')
                    self.y += 34
                    self.passos(sub)
                fundo = self.y - 10
                self.caixa(tipo, self.esq, topo, self.dir - self.esq, fundo - topo,
                           f'shape=umlFrame;whiteSpace=wrap;html=1;width=50;height=24;fillColor=none;'
                           f'swimlaneFillColor=none;{PRETO}fontStyle=1;')
                for sy in separadores:
                    self.linha('', self.esq, sy, self.dir, sy, f'html=1;endArrow=none;dashed=1;{PRETO}')
                self.y += 24


def gerar_pagina(nome, participantes, passos, indice):
    pg = Pagina(participantes)
    pg.passos(passos)
    altura = pg.y - Y0 + 20
    vidas = []
    for i, (chave, rotulo, ator) in enumerate(participantes):
        x = X0 + i * ESPACO
        estilo = ('shape=umlLifeline;perimeter=lifelinePerimeter;whiteSpace=wrap;html=1;container=0;'
                  f'collapsible=0;recursiveResize=0;outlineConnect=0;size={ALTURA_CAB};'
                  f'fillColor=#FFFFFF;{PRETO}')
        if ator:
            # Boneco com o nome logo abaixo (estilo padrão do draw.io para ator).
            estilo = estilo.replace(f'size={ALTURA_CAB}', 'size=40') + \
                'participant=umlActor;verticalAlign=top;spacingTop=36;labelBackgroundColor=#FFFFFF;whiteSpace=nowrap;'
            vidas.append(f'<mxCell id="v{i}" value="{escape(rotulo)}" style="{estilo}" vertex="1" parent="1">'
                         f'<mxGeometry x="{x + LARGURA / 2 - 10}" y="{Y0}" width="20" height="{altura}" as="geometry"/></mxCell>')
        else:
            vidas.append(f'<mxCell id="v{i}" value="{escape(rotulo)}" style="{estilo}" vertex="1" parent="1">'
                         f'<mxGeometry x="{x}" y="{Y0}" width="{LARGURA}" height="{altura}" as="geometry"/></mxCell>')
    titulo = (f'<mxCell id="titulo" value="{escape(nome)}" style="text;html=1;align=left;fontStyle=1;'
              f'fontSize=16;fontColor=#000000;" vertex="1" parent="1">'
              f'<mxGeometry x="{X0 - 20}" y="0" width="400" height="30" as="geometry"/></mxCell>')
    corpo = ''.join(vidas) + titulo + ''.join(pg.celulas)
    return (f'<diagram id="seq{indice}" name="{escape(nome)}"><mxGraphModel dx="1000" dy="800" grid="0" '
            f'gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
            f'pageWidth="1169" pageHeight="827" background="#FFFFFF" math="0" shadow="0"><root>'
            f'<mxCell id="0"/><mxCell id="1" parent="0"/>{corpo}</root></mxGraphModel></diagram>')


def main():
    paginas = ''.join(gerar_pagina(n, p, s, i) for i, (n, p, s) in enumerate(FLUXOS, 1))
    SAIDA.write_text(f'<mxfile host="app.diagrams.net" type="device">{paginas}</mxfile>\n', encoding='utf-8')
    print(f'{SAIDA} ({len(FLUXOS)} páginas)')


if __name__ == '__main__':
    main()
