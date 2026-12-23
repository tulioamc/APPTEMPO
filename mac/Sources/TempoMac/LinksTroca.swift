import Foundation
#if os(macOS)
import AppKit
#endif

/// Troca, dentro do arquivo de criação, o link do original pela cópia que está na _links da frente (etapa 4 da pasta do job).
/// Quem troca é o próprio programa (Photoshop, Illustrator, After), por script, e sempre numa cópia do arquivo. O arquivo de verdade
/// só é substituído no fim, depois de conferir a cópia, e a versão de antes fica na _arquivado. Qualquer dúvida: fica como estava.
struct LinksTroca {
    enum Programa: String { case photoshop, illustrator, after
        static func de(_ path: String) -> Programa? {
            switch (path as NSString).pathExtension.lowercased() {
            case "psd", "psb": return .photoshop
            case "ai": return .illustrator
            case "aep": return .after
            default: return nil
            }
        }
        var nome: String { self == .photoshop ? "Photoshop" : self == .illustrator ? "Illustrator" : "After Effects" }
    }
    struct Troca: Equatable { let origem: String; let serie: LinksDoJob.Serie?; let copia: String }
    struct Tarefa: Equatable { let arquivo: String; let pasta: String; var trocas: [Troca] }   // pasta = a da frente
    enum Fim: Equatable {
        case trocado(Int)
        case esperar(String)    // tenta de novo sozinho na próxima vez (nuvem, sincronizando, programa aberto)
        case pulou(String)      // precisa do Tulio (versão antiga, fonte faltando, programa sem suporte)
        case erro(String)       // tentou, não ficou certo e desistiu; o arquivo continua como estava
    }
    enum Resposta { case texto(String), semResposta, semPermissao, semEscrita, falhou(String) }

    /// Roda um script no programa e devolve o texto dele. O segundo valor é o arquivo que decide a versão do programa.
    var rodar: (Programa, String, String) -> Resposta
    /// Versões instaladas de cada programa (só o número principal). Vazio = não instalado.
    var versoes: (Programa) -> [Int]
    /// O programa está aberto pelo Tulio: não encosta.
    var aberto: (Programa) -> Bool = { _ in false }
    var sincronizando: (String) -> Bool = { _ in false }
    var agora: () -> Date = Date.init
    var descanso: TimeInterval = 600     // salvo há menos que isso: pode estar sincronizando ou em uso
    private let fm = FileManager.default

    init(rodar: @escaping (Programa, String, String) -> Resposta, versoes: @escaping (Programa) -> [Int]) { self.rodar = rodar; self.versoes = versoes }

    // MARK: - O que trocar

    /// Uma tarefa por arquivo, do nível mais fundo para o mais raso: a cópia de um AI só entra no After depois de pronta.
    /// Quem usa pode ser um original de fora do job: a troca é feita na cópia dele, nunca nele.
    static func plano(raiz: String, frentes: [String], itens: [LinksCopia.Item]) -> [Tarefa] {
        var ordem: [String] = [], tarefas: [String: Tarefa] = [:], nivel: [String: Int] = [:]
        for f in frentes {
            let pasta = raiz + "/" + f, daFrente = itens.filter { $0.frente == f }
            func copia(_ it: LinksCopia.Item) -> String { pasta + "/_links/" + it.copia }
            func real(_ p: String) -> String? {
                if dentro(p, raiz) { return p }
                return daFrente.first { $0.serie == nil && !$0.copia.isEmpty && LinksCopia.chave($0.origem) == LinksCopia.chave(p) }.map(copia)
            }
            for it in daFrente where it.estado == .copiado && !it.copia.isEmpty {   // trocado também: um arquivo novo pode ter chegado usando o mesmo original
                for p in it.usadoPor {
                    guard let arq = real(p), LinksDoJob.estado(arq) != .sumiu else { continue }   // arquivo apagado: não há o que trocar
                    let k = LinksCopia.chave(arq), t = Troca(origem: it.origem, serie: it.serie, copia: copia(it))
                    if tarefas[k] == nil { tarefas[k] = Tarefa(arquivo: arq, pasta: pasta, trocas: []); ordem.append(k) }
                    if !tarefas[k]!.trocas.contains(t) { tarefas[k]!.trocas.append(t) }
                }
            }
        }
        // profundidade: quem usa a cópia de um arquivo vem depois dele. Links em círculo param no limite.
        for _ in 0..<12 {
            for k in ordem { for t in tarefas[k]!.trocas { let c = LinksCopia.chave(t.copia); if tarefas[c] != nil, c != k { nivel[k] = min(12, max(nivel[k] ?? 0, (nivel[c] ?? 0) + 1)) } } }
        }
        return ordem.enumerated().sorted { (nivel[$0.element] ?? 0, $0.offset) < (nivel[$1.element] ?? 0, $1.offset) }.map { tarefas[$0.element]! }
    }

    /// A pasta do job mudou de lugar: links que apontavam para uma frente dela e hoje não existem, mas existem no lugar novo.
    static func mudouDeLugar(raiz: String, frentes: [String], arquivos: [String]) -> [Tarefa] {
        arquivos.compactMap { arq in
            guard let frente = frentes.first(where: { dentro(arq, raiz + "/" + $0) }), let ls = LinksDoJob.ler(arq) else { return nil }
            let trocas: [Troca] = ls.compactMap { l in
                guard !dentro(l.path, raiz), [.sumiu, .fora].contains(LinksDoJob.estado(l.path)) else { return nil }
                for f in frentes {
                    guard let r = l.path.range(of: "/" + f + "/", options: [.caseInsensitive, .backwards]) else { continue }
                    let novo = raiz + "/" + f + "/" + l.path[r.upperBound...]
                    if [.ok, .pasta].contains(LinksDoJob.estado(novo)) { return Troca(origem: l.path, serie: l.serie, copia: novo) }
                }
                return nil
            }
            return trocas.isEmpty ? nil : Tarefa(arquivo: arq, pasta: raiz + "/" + frente, trocas: trocas)
        }
    }

    // MARK: - Um arquivo

    func trocar(_ t: Tarefa) -> Fim {
        let arq = t.arquivo, nome = (arq as NSString).lastPathComponent
        guard let prog = Programa.de(arq) else { return .pulou("O Tempo só troca links de Photoshop, Illustrator e After.") }
        if let r = Self.conflito(nome) { return .pulou(r) }
        if aberto(prog) { return .esperar("O \(prog.nome) está aberto.") }
        // só na nuvem, com o Dropbox ligado: ajusta uma cópia baixada e envia por cima. No Mac ele continua "somente online".
        var lido = arq, versaoNaNuvem: String?, baixado: String?
        defer { if let b = baixado { try? fm.removeItem(atPath: b) } }
        switch LinksDoJob.estado(arq) {
        case .ok: break
        case .nuvem where Nuvem.remota(arq):
            let t = Nuvem.temporaria(); baixado = t; lido = t + "/" + nome
            guard let v = Nuvem.baixarDoDropbox(arq, para: lido) else { return .esperar("Não consegui baixar do Dropbox agora.") }
            versaoNaNuvem = v
        case .nuvem: return .esperar("Está só na nuvem.")
        case .fora: return .esperar("O HD está desligado.")
        default: return .esperar("O arquivo não está mais na pasta.")
        }
        if sincronizando(arq) || agora().timeIntervalSince(Self.mudou(arq)) < descanso { return .esperar("Foi salvo há pouco ou está sincronizando.") }
        guard let antes = LinksDoJob.detalhes(em: lido) else { return .pulou("Não consegui ler os links.") }
        let trocas = t.trocas.filter { x in antes.contains { Self.mesmo($0.path, $0.serie, x.origem, x.serie) } }
        if trocas.isEmpty { return .trocado(0) }
        var pedidos: [[String: Any]] = []
        for x in trocas {
            switch LinksDoJob.estado(x.copia) {
            case .ok where x.serie == nil: pedidos.append(["de": Self.formas(x.origem), "para": Self.uri(x.copia)])
            case .pasta:
                guard let s = x.serie, let q = (try? fm.contentsOfDirectory(atPath: x.copia))?.filter(s.tem).sorted().first else { return .esperar("A cópia da sequência está incompleta.") }
                pedidos.append(["de": Self.formas(x.origem), "ini": Self.formas(s.inicio), "fim": Self.formas(s.fim), "para": Self.uri(x.copia + "/" + q)])
            case .nuvem: return .esperar("A cópia do link está só na nuvem.")
            default: return .esperar("A cópia do link não está na _links.")
            }
        }
        let instaladas = versoes(prog)
        guard !instaladas.isEmpty else { return .pulou("O \(prog.nome) não está instalado.") }
        if prog != .photoshop {   // salvar numa versão mais nova impediria de abrir na antiga; o PSD é o mesmo em todas
            guard let v = Self.versao(lido, prog) else { return .pulou("Não consegui ver em que versão do \(prog.nome) foi salvo.") }
            guard instaladas.contains(v) else { return .pulou(v < instaladas.max()! ? "Foi salvo numa versão antiga do \(prog.nome). Abra e salve na atual." : "Foi salvo numa versão mais nova do \(prog.nome).") }
        }

        let pasta = (arq as NSString).deletingLastPathComponent
        // na mesma pasta do original, para os caminhos relativos do programa saírem certos
        let copia = pasta + "/.tempo-" + UUID().uuidString.prefix(8) + " " + nome
        let marca = Self.marca(arq)
        guard let h = LinksCopia.digital(lido) else { return .esperar("Não consegui ler o arquivo inteiro.") }
        defer { try? fm.removeItem(atPath: copia) }   // só a cópia de trabalho
        do { try fm.copyItem(atPath: lido, toPath: copia) } catch { return .erro("Não consegui fazer a cópia de trabalho.") }

        let fontes = prog == .illustrator ? Self.fontes(lido) : []
        var contas = ""
        switch rodar(prog, Self.script(prog, "trocar", ["arq": Self.uri(copia), "trocas": pedidos, "fontes": fontes]), lido) {
        case .texto(let r):
            let p = r.components(separatedBy: "|")
            guard p.count >= 3, p[0] == "ok" else { return Self.motivo(p) }
            contas = p[1] + "|" + p[2]
        case let r: return Self.semTexto(r, prog)
        }
        // o arquivo salvo diz a verdade: todos os pedidos trocados e os outros links iguais
        guard let depois = LinksDoJob.detalhes(em: copia) else { return .erro("A cópia salva não pôde ser lida.") }
        for x in trocas {
            if depois.contains(where: { Self.mesmo($0.path, $0.serie, x.origem, x.serie) }) { return .erro("Um link continuou no original: \((x.origem as NSString).lastPathComponent).") }
            guard depois.contains(where: { LinksCopia.chave($0.path) == LinksCopia.chave(x.copia) }) else { return .erro("Um link não ficou na cópia: \((x.copia as NSString).lastPathComponent).") }
        }
        for a in antes where !trocas.contains(where: { Self.mesmo(a.path, a.serie, $0.origem, $0.serie) }) {
            guard depois.contains(where: { Self.mesmo(a.path, a.serie, $0.path, $0.serie) }) else { return .erro("Outro link mudou sem querer: \((a.path as NSString).lastPathComponent).") }
        }
        // abre de novo: tem que ter a mesma quantidade de coisas e nenhum link faltando a mais
        switch rodar(prog, Self.script(prog, "conferir", ["arq": Self.uri(copia), "original": Self.formas(nome)]), lido) {
        case .texto(let r):
            let p = r.components(separatedBy: "|")
            guard p.count >= 3, p[0] == "ok" else { return Self.motivo(p) }
            guard p[1] + "|" + p[2] == contas else { return .erro("A cópia reaberta não bateu com o original.") }
        case let r: return Self.semTexto(r, prog)
        }
        guard Self.marca(arq) == marca, LinksCopia.digital(lido) == h else { return .esperar("Foi aberto ou salvo no meio da troca.") }

        if let v = versaoNaNuvem, let r = Nuvem.remoto {   // a versão de antes é copiada dentro da nuvem; o envio só entra se ninguém mexeu
            guard let alvo = lugarDaReserva(arq, em: t.pasta + "/_arquivado"), r.guardar(arq, alvo) else { return .erro("Não consegui guardar a versão de antes no Dropbox.") }
            return r.enviar(copia, arq, v) ? .trocado(trocas.count) : .erro("O Dropbox não aceitou o arquivo novo. O de antes continua lá.")
        }
        guard let reserva = guardar(arq, em: t.pasta + "/_arquivado"), LinksCopia.digital(reserva) == h else { return .erro("Não consegui guardar a versão de antes.") }
        let hc = LinksCopia.digital(copia)
        // última olhada, logo antes de trocar
        guard Self.marca(arq) == marca else { try? fm.removeItem(atPath: reserva); return .esperar("Foi aberto ou salvo no meio da troca.") }
        // rename troca de uma vez só: nunca existe um momento sem arquivo
        guard rename(copia, arq) == 0 else {
            if LinksCopia.digital(arq) != h { restaurar(arq, reserva) }
            return .erro("Não consegui colocar o arquivo novo no lugar.")
        }
        guard hc != nil, LinksCopia.digital(arq) == hc else { restaurar(arq, reserva); return .erro("O arquivo novo não ficou inteiro. Voltei o de antes.") }
        return .trocado(trocas.count)
    }

    private func guardar(_ arq: String, em pasta: String) -> String? {
        lugarDaReserva(arq, em: pasta).flatMap { (try? fm.copyItem(atPath: arq, toPath: $0)) != nil ? $0 : nil }
    }
    private func lugarDaReserva(_ arq: String, em pasta: String) -> String? {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd HH'h'mm"
        let nome = (arq as NSString).lastPathComponent, e = (nome as NSString).pathExtension
        let base = (nome as NSString).deletingPathExtension + " (antes da troca de links " + f.string(from: agora()) + ")"
        try? fm.createDirectory(atPath: pasta, withIntermediateDirectories: true)
        for n in 1...99 {
            let alvo = pasta + "/" + base + (n > 1 ? " \(n)" : "") + "." + e
            if !fm.fileExists(atPath: alvo) { return alvo }
        }
        return nil
    }
    private func restaurar(_ arq: String, _ reserva: String) {
        let volta = (arq as NSString).deletingLastPathComponent + "/.tempo-" + UUID().uuidString.prefix(8) + ".volta"
        guard (try? fm.copyItem(atPath: reserva, toPath: volta)) != nil else { return }
        if rename(volta, arq) != 0 { try? fm.removeItem(atPath: volta) }
    }

    // MARK: - Registro

    /// Depois de trocar: a cópia que teve links trocados por dentro mudou de conteúdo por nossa causa, e um item só está
    /// trocado quando todos os arquivos que o usam apontam para a cópia.
    static func anotar(_ itens: inout [LinksCopia.Item], raiz: String, frentes: [String], tarefa: Tarefa) {
        for i in itens.indices where !itens[i].copia.isEmpty {
            let c = raiz + "/" + itens[i].frente + "/_links/" + itens[i].copia
            if LinksCopia.chave(c) == LinksCopia.chave(tarefa.arquivo), LinksDoJob.estado(c) == .ok, let h = LinksCopia.digital(c) { itens[i].digital = h; itens[i].copiaMarca = LinksCopia.marcaDe(c) }
        }
        let mexidos = itens.indices.filter { i in tarefa.trocas.contains { LinksCopia.chave($0.origem) == LinksCopia.chave(itens[i].origem) && $0.serie == itens[i].serie } }
        for i in mexidos {
            let it = itens[i], abertas = plano(raiz: raiz, frentes: [it.frente], itens: itens).filter { t in t.trocas.contains { LinksCopia.chave($0.origem) == LinksCopia.chave(it.origem) && $0.serie == it.serie } }
            let falta = abertas.contains { t in LinksDoJob.ler(t.arquivo)?.contains { mesmo($0.path, $0.serie, it.origem, it.serie) } ?? true }
            // um usuário que ainda não tem cópia no job continua no original
            let semCopia = it.usadoPor.contains { p in !dentro(p, raiz) && !itens.contains { $0.frente == it.frente && !$0.copia.isEmpty && LinksCopia.chave($0.origem) == LinksCopia.chave(p) } }
            if !falta && !semCopia { itens[i].trocado = true; itens[i].usadoPor = [] }   // a próxima varredura preenche de novo se alguém ainda usar o original
        }
    }

    /// Arquivos de criação de um job que podem ter link para dentro dele: os das frentes e as cópias da _links.
    static func arquivos(raiz: String, frentes: [String]) -> [String] {
        frentes.flatMap { f -> [String] in
            guard let e = FileManager.default.enumerator(atPath: raiz + "/" + f) else { return [] }
            var r: [String] = []
            while let rel = e.nextObject() as? String {
                let nome = (rel as NSString).lastPathComponent
                if e.fileAttributes?[.type] as? FileAttributeType == .typeDirectory {
                    if (nome.hasPrefix("_") && nome != "_links") || nome.hasPrefix(".") || nome.lowercased().contains("auto-save") { e.skipDescendants() }
                } else if !nome.hasPrefix("."), !nome.hasPrefix("~"), Programa.de(nome) != nil { r.append(raiz + "/" + f + "/" + rel) }
            }
            return r.sorted { ($0.contains("/_links/") ? 0 : 1, $0) < ($1.contains("/_links/") ? 0 : 1, $1) }
        }
    }

    // MARK: - Miúdos

    private static func dentro(_ p: String, _ pasta: String) -> Bool { LinksCopia.chave(p).hasPrefix(LinksCopia.chave(pasta) + "/") }
    private static func mesmo(_ a: String, _ sa: LinksDoJob.Serie?, _ b: String, _ sb: LinksDoJob.Serie?) -> Bool { LinksCopia.chave(a) == LinksCopia.chave(b) && sa == sb }
    private static func mudou(_ p: String) -> Date { (try? FileManager.default.attributesOfItem(atPath: p))?[.modificationDate] as? Date ?? .distantPast }
    private static func marca(_ p: String) -> String { var s = stat(); return stat(p, &s) == 0 ? "\(s.st_ino):" + LinksCopia.marcaDe(p) : "" }

    static func conflito(_ nome: String) -> String? {
        let n = nome.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: nil)
        return ["conflicted copy", "copia em conflito", "copia conflitante", "[conflict]", "(conflict"].contains { n.contains($0) } ? "É uma cópia em conflito da nuvem. Escolha qual vale." : nil
    }

    /// Versão principal do programa que salvou o arquivo.
    static func versao(_ path: String, _ p: Programa) -> Int? {
        guard let d = try? Data(contentsOf: URL(fileURLWithPath: path), options: .mappedIfSafe) else { return nil }
        if p == .after {
            // RIFX … 'head': 4 letras, tamanho, 4 bytes, e os 4 bytes da versão (5 + 3 bits formam o número principal)
            guard let r = d.prefix(256).range(of: Data("head".utf8)), r.upperBound + 12 <= d.count else { return nil }
            let i = r.upperBound + 8, v = d[i..<(i + 4)].reduce(0) { $0 << 8 | Int($1) }
            return (v >> 26 & 31) * 8 + (v >> 19 & 7)
        }
        guard let r = d.range(of: Data("%%AI8_CreatorVersion: ".utf8)) else { return nil }
        return Int(String(decoding: d[r.upperBound..<min(d.count, r.upperBound + 8)].prefix { $0 >= 48 && $0 <= 57 }, as: UTF8.self))
    }

    /// Fontes usadas por um AI (lista do XMP). Se faltar alguma, salvar trocaria a letra: o script confere e pula.
    static func fontes(_ path: String) -> [String] {
        guard let d = try? Data(contentsOf: URL(fileURLWithPath: path), options: .mappedIfSafe), let a = d.range(of: Data("<xmpTPg:Fonts>".utf8)), let z = d.range(of: Data("</xmpTPg:Fonts>".utf8), in: a.upperBound..<d.count) else { return [] }
        let t = String(decoding: d[a.upperBound..<z.lowerBound], as: UTF8.self) as NSString
        guard let re = try? NSRegularExpression(pattern: "stFnt:fontName(?:=\"([^\"]*)\"|>([^<]*)<)") else { return [] }
        let r = re.matches(in: t as String, range: NSRange(location: 0, length: t.length)).map { m in t.substring(with: m.range(at: 1).location != NSNotFound ? m.range(at: 1) : m.range(at: 2)) }
        return Array(Set(r)).sorted()
    }

    private static func motivo(_ p: [String]) -> Fim {
        let x = p.count > 2 ? p[2] : ""
        switch p.count > 1 ? p[1] : "" {
        case "versao": return .pulou("Foi salvo numa versão antiga. Abra e salve na atual.")
        case "fonte": return .pulou("Falta a fonte \(x) neste Mac.")
        case "camada": return .pulou("Usa camadas de \(x) que não consegui achar na cópia com o mesmo nome e tamanho.")
        case "estilo": return .pulou("As camadas de \(x) têm estilos que o After importaria diferente.")
        case "tamanho": return .erro("\(x) ficou com outro tamanho ou duração na troca.")
        case "aberto": return .esperar("Foi aberto no meio da troca.")
        case "ocupado": return .esperar("O programa já estava com um arquivo aberto.")
        case "bloqueado": return .pulou("Não consegui mexer na camada de \(x).")
        default: return .erro("O programa deu erro: \(x.isEmpty ? String(p.joined(separator: "|").prefix(200)) : x).")
        }
    }
    private static func semTexto(_ r: Resposta, _ p: Programa) -> Fim {
        switch r {
        case .semResposta: return .pulou("O \(p.nome) parou numa janela pedindo resposta.")
        case .semPermissao: return .pulou("Falta deixar o Tempo controlar o \(p.nome).")
        case .semEscrita: return .pulou("Ligue no After: Preferences › Scripting & Expressions › Allow Scripts to Write Files. Sem isso ele não me responde.")
        case .falhou(let m): return .erro("O \(p.nome) não respondeu: \(m)")
        case .texto: return .erro("")
        }
    }

    /// O script compara o caminho nas duas formas de acento que o Mac usa.
    private static func formas(_ p: String) -> [String] { Array(Set([p.precomposedStringWithCanonicalMapping, p.decomposedStringWithCanonicalMapping])).sorted() }
    /// Caminho no formato do ExtendScript, que lê % como código.
    private static func uri(_ p: String) -> String {
        p.addingPercentEncoding(withAllowedCharacters: CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/-_.~")) ?? p
    }

    // MARK: - Scripts (ExtendScript)

    static func script(_ p: Programa, _ acao: String, _ dados: [String: Any]) -> String {
        var d = dados; d["acao"] = acao
        let json = String(decoding: (try? JSONSerialization.data(withJSONObject: d, options: [.sortedKeys])) ?? Data("{}".utf8), as: UTF8.self)
        let corpo = p == .photoshop ? photoshop : p == .illustrator ? illustrator : after
        // só ASCII: sem saber a codificação, o ExtendScript lê o arquivo no idioma do Mac
        return ("(function(P){\n" + comum + corpo + "\n})(" + json + ");\n").unicodeScalars.map { $0.isASCII ? String($0) : String($0).utf16.map { String(format: "\\u%04x", $0) }.joined() }.joined()
    }

    /// Resposta: ok|quantidade|links faltando, ou erro|motivo|detalhe.
    private static let comum = #"""
    function limpo(s) { return String(s).replace(/[|\r\n]/g, ' '); }
    function erro(m, x) { return { tempo: 'erro|' + m + '|' + limpo(x || '') }; }
    function fim(e) { return e && e.tempo ? e.tempo : 'erro|script|' + limpo((e && e.message || e) + (e && e.line ? ' (linha ' + e.line + ')' : '')); }
    function igual(s, l) { s = String(s).toLowerCase(); for (var i = 0; i < l.length; i++) if (l[i].toLowerCase() === s) return true; return false; }
    function serie(nome, t) {
      var n = String(nome).toLowerCase();
      for (var i = 0; i < t.ini.length; i++) for (var j = 0; j < t.fim.length; j++) {
        var a = t.ini[i].toLowerCase(), z = t.fim[j].toLowerCase();
        if (n.length > a.length + z.length && n.substr(0, a.length) === a && n.substr(n.length - z.length) === z && /^[0-9]+$/.test(n.substring(a.length, n.length - z.length))) return true;
      }
      return false;
    }
    /* Trocar não pode criar nem perder nada, nem deixar mais links faltando do que já faltavam. */
    function bate(a, b) { a = a.split('|'); b = b.split('|'); if (a[1] !== b[1] || Number(b[2]) > Number(a[2])) throw erro('script', 'itens ' + a[1] + ' > ' + b[1] + ', links faltando ' + a[2] + ' > ' + b[2]); }
    function acha(f) {
      if (!f) return null;
      for (var i = 0; i < (P.trocas || []).length; i++) {
        var t = P.trocas[i];
        if (t.ini ? (igual(f.parent.fsName, t.de) && serie(decodeURI(f.name), t)) : igual(f.fsName, t.de)) return t;
      }
      return null;
    }

    """#

    private static let photoshop = #"""
    function s(x) { return stringIDToTypeID(x); }
    function camadas() {
      var r = new ActionReference(); r.putProperty(s('property'), s('numberOfLayers')); r.putEnumerated(s('document'), s('ordinal'), s('targetEnum'));
      var n = executeActionGet(r).getInteger(s('numberOfLayers')), l = [], fundo = 1;
      try { app.activeDocument.backgroundLayer; fundo = 0; } catch (e) {}
      for (var i = fundo; i <= n; i++) {
        var q = new ActionReference(); q.putIndex(s('layer'), i);
        var d; try { d = executeActionGet(q); } catch (e) { continue; }
        var c = { id: d.getInteger(s('layerID')), nome: d.getString(s('name')), link: null };
        if (d.hasKey(s('smartObject'))) {
          var o = d.getObjectValue(s('smartObject'));
          if (o.hasKey(s('linked')) && o.getBoolean(s('linked')) && o.hasKey(s('link'))) {
            var t = o.getType(s('link'));
            if (t === DescValueType.ALIASTYPE) c.link = o.getPath(s('link'));
            else if (t === DescValueType.STRINGTYPE) c.link = new File(o.getString(s('link')));
          }
        }
        l.push(c);
      }
      return l;
    }
    function contas(l) { var f = 0; for (var i = 0; i < l.length; i++) if (l[i].link && !l[i].link.exists) f++; return 'ok|' + l.length + '|' + f; }
    if (P.acao === 'livre') return 'ok|' + app.documents.length + '|0';
    var antes = app.displayDialogs, doc = null;
    app.displayDialogs = DialogModes.NO;
    try {
      if (P.acao === 'trocar' && app.documents.length) throw erro('ocupado');
      doc = app.open(new File(P.arq));
      app.activeDocument = doc;
      var l = camadas();
      if (P.acao === 'trocar') {
        var c0 = contas(l);
        for (var i = 0; i < l.length; i++) {
          var t = acha(l[i].link); if (!t) continue;
          var agora = camadas()[i]; if (!agora || !acha(agora.link)) continue;   // camadas que dividem o mesmo objeto trocam juntas
          var r = new ActionReference(); r.putIdentifier(s('layer'), l[i].id);
          var d = new ActionDescriptor(); d.putReference(s('null'), r); d.putBoolean(s('makeVisible'), false);
          executeAction(s('select'), d, DialogModes.NO);
          var b0 = doc.activeLayer.bounds, e = new ActionDescriptor(); e.putPath(s('null'), new File(t.para));
          try { executeAction(s('placedLayerRelinkToFile'), e, DialogModes.NO); } catch (x) { throw erro('bloqueado', l[i].nome); }
          var b1 = doc.activeLayer.bounds;
          for (var k = 0; k < 4; k++) if (Math.abs(b0[k].as('px') - b1[k].as('px')) > 1) throw erro('tamanho', l[i].nome);
        }
        doc.save();
        l = camadas(); bate(c0, contas(l));
      }
      var r0 = contas(l);
      doc.close(SaveOptions.DONOTSAVECHANGES); doc = null;
      if (P.acao === 'conferir') for (var j = 0; j < app.documents.length; j++) if (igual(app.documents[j].name, P.original)) throw erro('aberto');
      return r0;
    } catch (e) {
      try { if (doc) doc.close(SaveOptions.DONOTSAVECHANGES); } catch (x) {}
      return fim(e);
    } finally { app.displayDialogs = antes; }
    """#

    private static let illustrator = #"""
    function arquivo(p) { try { return p.file; } catch (e) { return null; } }
    function contas(d) { var f = 0; for (var i = 0; i < d.placedItems.length; i++) { var a = arquivo(d.placedItems[i]); if (!a || !a.exists) f++; } return 'ok|' + d.pageItems.length + '|' + f; }
    /* Destrava a camada e os grupos do item, faz e devolve tudo como estava. */
    function solto(it, faz) {
      var l = [], o = it;
      while (o && o.typename !== 'Document') { l.unshift(o); o = o.parent; }
      var antes = [];
      for (var i = 0; i < l.length; i++) {
        var a = { o: l[i], t: l[i].locked };
        if (l[i].typename === 'Layer') { a.v = l[i].visible; if (!a.v) l[i].visible = true; } else { a.h = l[i].hidden; if (a.h) l[i].hidden = false; }
        if (a.t) l[i].locked = false;
        antes.push(a);
      }
      try { faz(); } finally {
        for (var j = antes.length - 1; j >= 0; j--) { var b = antes[j]; if (b.t) b.o.locked = true; if (b.v === false) b.o.visible = false; if (b.h) b.o.hidden = true; }
      }
    }
    if (P.acao === 'livre') return 'ok|' + app.documents.length + '|0';
    var nivel = app.userInteractionLevel, doc = null;
    app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
    try {
      if (P.acao === 'trocar' && app.documents.length) throw erro('ocupado');
      for (var i = 0; i < (P.fontes || []).length; i++) { try { app.textFonts.getByName(P.fontes[i]); } catch (e) { throw erro('fonte', P.fontes[i]); } }
      doc = app.open(new File(P.arq));
      if (P.acao === 'trocar') {
        var c0 = contas(doc), l = []; for (var j = 0; j < doc.placedItems.length; j++) l.push(doc.placedItems[j]);
        for (var k = 0; k < l.length; k++) (function (it) {
          var f = arquivo(it), t = acha(f); if (!t) return;
          var g = it.geometricBounds, nome = decodeURI(f.name);
          try { solto(it, function () { it.relink(new File(t.para)); }); } catch (e) { throw erro('bloqueado', nome); }
          var n = it.geometricBounds;
          for (var q = 0; q < 4; q++) if (Math.abs(g[q] - n[q]) > 0.1) throw erro('tamanho', nome);
        })(l[k]);
        bate(c0, contas(doc));
        doc.save();
      }
      var r = contas(doc);
      doc.close(SaveOptions.DONOTSAVECHANGES); doc = null;
      if (P.acao === 'conferir') for (var m = 0; m < app.documents.length; m++) if (igual(app.documents[m].name, P.original)) throw erro('aberto');
      return r;
    } catch (e) {
      try { if (doc) doc.close(SaveOptions.DONOTSAVECHANGES); } catch (x) {}
      return fim(e);
    } finally { app.userInteractionLevel = nivel; }
    """#

    private static let after = #"""
    function arquivo(src) { if (!(src instanceof FileSource)) return null; if (src.file) return src.file; return src.missingFootagePath ? new File(src.missingFootagePath) : null; }
    function itens() { var l = []; for (var i = 1; i <= app.project.numItems; i++) l.push(app.project.item(i)); return l; }
    function contas() { var l = itens(), f = 0; for (var i = 0; i < l.length; i++) if (l[i] instanceof FootageItem && l[i].footageMissing) f++; return 'ok|' + l.length + '|' + f; }
    var AJUSTES = ['alphaMode', 'invertAlpha', 'premulColor', 'fieldSeparationType', 'highQualityFieldSeparation', 'removePulldown', 'conformFrameRate', 'loop'];
    function ler(src) { var r = {}; for (var i = 0; i < AJUSTES.length; i++) { try { r[AJUSTES[i]] = src[AJUSTES[i]]; } catch (e) {} } return r; }
    function por(src, r) { for (var i = 0; i < AJUSTES.length; i++) { var k = AJUSTES[i]; try { if (r[k] !== undefined && String(src[k]) !== String(r[k])) src[k] = r[k]; } catch (e) {} } }
    function medida(it) { return [it.width, it.height, it.pixelAspect, it.duration]; }
    function difere(a, b) { return a[0] !== b[0] || a[1] !== b[1] || Math.abs(a[2] - b[2]) > 0.001 || Math.abs(a[3] - b[3]) > 0.02; }
    function camadaDe(it, f) { var n = '/' + decodeURI(f.name); return it.name.length > n.length && it.name.substr(it.name.length - n.length) === n ? it.name.substr(0, it.name.length - n.length) : null; }
    function trocaUm(it, t, nome) {
      var a = ler(it.mainSource), m = medida(it), n = it.name;
      if (t.ini) it.replaceWithSequence(new File(t.para), false); else it.replace(new File(t.para));
      por(it.mainSource, a);
      if (t.ini && difere(m, medida(it))) { it.replaceWithSequence(new File(t.para), true); por(it.mainSource, a); }   // numeração com falhas: em ordem de nome
      if (difere(m, medida(it))) throw erro('tamanho', nome);
      if (n !== nome && it.name !== n) it.name = n;
    }
    function temEstilo(c) { try { return c.property('ADBE Layer Styles').enabled; } catch (e) { return false; } }
    /* Cada camada de um PSD ou AI é um item próprio, e replace() traria o arquivo inteiro. Importa a cópia em camadas,
       casa pelo nome e tamanho, troca nas composições e tira o que sobrou da importação. */
    function trocaCamadas(l, t, nome) {
      var modos = [ImportAsType.COMP_CROPPED_LAYERS, ImportAsType.COMP], falta = l;
      for (var m = 0; m < modos.length && falta.length; m++) {
        var tinha = {}, i, j; var a = itens(); for (i = 0; i < a.length; i++) tinha[a[i].id] = true;
        var o = new ImportOptions(new File(t.para)); if (!o.canImportAs(modos[m])) continue; o.importAs = modos[m];
        app.project.importFile(o);
        var novos = [], estilo = {}, resto = []; a = itens(); for (i = 0; i < a.length; i++) if (!tinha[a[i].id]) novos.push(a[i]);
        for (i = 0; i < novos.length; i++) if (novos[i] instanceof CompItem) for (j = 1; j <= novos[i].numLayers; j++) { var c = novos[i].layer(j); if (c.source && temEstilo(c)) estilo[c.source.id] = true; }
        var fica = {};
        for (i = 0; i < falta.length; i++) {
          var it = falta[i].it, cam = falta[i].cam, achou = [];
          for (j = 0; j < novos.length; j++) if (novos[j] instanceof FootageItem && novos[j].mainSource instanceof FileSource && camadaDe(novos[j], novos[j].mainSource.file) === cam && !difere(medida(it), medida(novos[j])) && !fica[novos[j].id]) achou.push(novos[j]);
          if (achou.length !== 1) { resto.push(falta[i]); continue; }
          var n = achou[0], comps = it.usedIn, k, q;
          por(n.mainSource, ler(it.mainSource));
          for (k = 0; k < comps.length; k++) for (q = 1; q <= comps[k].numLayers; q++) {
            var y = comps[k].layer(q); if (!(y instanceof AVLayer) || !y.source || y.source.id !== it.id) continue;
            if (estilo[n.id] && !temEstilo(y)) throw erro('estilo', nome);
            var preso = y.locked; if (preso) y.locked = false;
            y.replaceSource(n, false);
            if (preso) y.locked = true;
          }
          n.parentFolder = it.parentFolder; n.label = it.label; n.comment = it.comment; fica[n.id] = true;
          it.remove();
        }
        for (i = 0; i < novos.length; i++) if (novos[i] instanceof CompItem) novos[i].remove();
        for (i = 0; i < novos.length; i++) if (novos[i] instanceof FootageItem && !fica[novos[i].id]) novos[i].remove();
        for (i = novos.length - 1; i >= 0; i--) if (novos[i] instanceof FolderItem) novos[i].remove();
        falta = resto;
      }
      if (falta.length) throw erro('camada', nome);
    }
    var emUso = app.project && (app.project.file || app.project.numItems);
    if (P.acao === 'livre') return 'ok|' + (emUso ? 1 : 0) + '|0';
    var aberto = false;
    app.beginSuppressDialogs();
    try {
      if (emUso) throw erro(P.acao === 'trocar' ? 'ocupado' : 'aberto');   // abrir outro fecharia o dele
      if (!app.open(new File(P.arq))) throw erro('script', 'não abriu');
      aberto = true;
      if (!app.project.file) throw erro('versao');
      if (P.acao === 'trocar') {
        var c0 = contas(), l = itens(), emCamadas = [], i, j;
        for (i = 0; i < l.length; i++) {
          var it = l[i];
          if ((it instanceof FootageItem || it instanceof CompItem) && it.proxySource) {
            var fp = arquivo(it.proxySource), tp = acha(fp);
            if (tp) { var up = it.useProxy; if (tp.ini) it.setProxyWithSequence(new File(tp.para), false); else it.setProxy(new File(tp.para)); it.useProxy = up; }
          }
          if (!(it instanceof FootageItem)) continue;
          var f = arquivo(it.mainSource), t = acha(f); if (!t) continue;
          var nome = decodeURI(f.name), cam = camadaDe(it, f);
          if (cam === null && !t.ini && it.name !== nome && /\.(psd|psb|ai|eps|pdf)$/i.test(nome)) throw erro('camada', nome);   // renomeado: pode ser uma camada
          if (cam === null || t.ini) { trocaUm(it, t, nome); continue; }
          for (j = 0; j < emCamadas.length; j++) if (emCamadas[j].t === t) break;
          if (j === emCamadas.length) emCamadas.push({ t: t, nome: nome, l: [] });
          emCamadas[j].l.push({ it: it, cam: cam });
        }
        for (i = 0; i < emCamadas.length; i++) trocaCamadas(emCamadas[i].l, emCamadas[i].t, emCamadas[i].nome);
        bate(c0, contas());
        app.project.save();
      }
      var r = contas();
      app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
      return r;
    } catch (e) {
      try { if (aberto) app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); } catch (x) {}
      return fim(e);
    } finally { app.endSuppressDialogs(false); }
    """#
}
