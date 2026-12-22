import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

/// Copia para a _links da frente tudo que os arquivos dela usam e que está fora da pasta do job.
/// Sempre copia, nunca move: o original não é tocado. Vale só para jobs montados pelo Tempo (projetos novos).
struct LinksCopia {
    enum Estado: String, Codable {
        case copiado, conflito          // conflito: o original e a cópia mudaram; o Tulio escolhe
        case grande                     // acima do limite: pergunta antes
        case nuvem, sumiu, fora, erro   // ainda sem cópia
        case pasta                      // pasta sem a lista de quadros: não copia, para não levar uma pasta inteira
    }
    struct Item: Codable, Equatable {
        var origem: String, frente: String
        var copia = ""                  // nome dentro da _links
        var estado = Estado.erro
        var digital = "", origemDigital = "", origemMarca = "", copiaMarca = ""   // conteúdo de cada lado na hora da cópia; marca = tamanho + data
        var ino = ""                    // número do original no disco, para achar se ele for renomeado
        var em = "", tamanho = 0
        var liberado = false            // o Tulio deixou copiar mesmo sendo grande
        var trocado = false             // o link do arquivo já aponta para a cópia (etapa 4)
        var usadoPor: [String] = []
        var serie: LinksDoJob.Serie?    // sequência de imagens: só estes quadros da pasta
        var dispensado: Bool?           // o Tulio mandou deixar como está: não pergunta mais (opcional para ler registros antigos)
    }
    struct Resumo: Equatable { var copiados: [String] = [], atualizados: [String] = [], naoLidos: [String] = [] }

    let raiz: String
    let frentes: [String]
    var marca: String?                  // pasta de marca do cliente: fica de fora da cópia
    var limite = 500 * 1_000_000
    var itens: [Item] = []
    private(set) var vistos = Set<Int>()   // itens que algum arquivo ainda usava na última varredura
    private let fm = FileManager.default

    init(raiz: String, frentes: [String], marca: String? = nil, itens: [Item] = []) {
        self.raiz = raiz; self.frentes = frentes; self.marca = marca; self.itens = itens
    }

    // MARK: - Varredura

    mutating func sincronizar() -> Resumo {
        var r = Resumo()
        vistos = []
        for f in frentes {
            let pasta = raiz + "/" + f
            var dir: ObjCBool = false
            guard fm.fileExists(atPath: pasta, isDirectory: &dir), dir.boolValue else { continue }
            let (links, naoLidos) = LinksDoJob.varrer(abertos(pasta))
            r.naoLidos += naoLidos
            var usos: [String: (LinksDoJob.Link, [String])] = [:], ordem: [String] = []
            for l in links where !dentro(l.path, raiz) && (l.serie != nil || !dentro(raiz, l.path)) && !(marca.map { dentro(l.path, $0) } ?? false) {
                let k = Self.chave(l.path) + (l.serie.map { "\0\($0.inicio)\0\($0.fim)" } ?? "")
                if usos[k] == nil { usos[k] = (l, []); ordem.append(k) }
                usos[k]!.1.append(l.de)
            }
            for k in ordem {
                let (l, por) = usos[k]!
                let i = itens.firstIndex { $0.frente == f && Self.chave($0.origem) == Self.chave(l.path) && $0.serie == l.serie } ?? { itens.append(Item(origem: l.path, frente: f, serie: l.serie)); return itens.count - 1 }()
                vistos.insert(i)
                itens[i].usadoPor = por
                itens[i].serie = l.serie   // a lista de quadros pode ter mudado
                tratar(i, l.estado, &r)
            }
        }
        return r
    }

    private mutating func tratar(_ i: Int, _ e: LinksDoJob.Estado, _ r: inout Resumo) {
        let it = itens[i], destino = caminhoDaCopia(it)
        let temCopia = !it.copia.isEmpty && fm.fileExists(atPath: destino)
        if e == .nuvem, !temCopia, Nuvem.remota(it.origem) { copiar(i, &r); if itens[i].estado == .erro { itens[i].estado = .nuvem }; return }
        guard e == .ok || e == .pasta else {
            // com a cópia pronta, o original sumir não atrapalha
            if !temCopia { itens[i].estado = e == .nuvem ? .nuvem : e == .fora ? .fora : .sumiu }
            return
        }
        if e == .pasta, !temCopia {
            guard let s = it.serie else { itens[i].estado = .pasta; return }
            guard let q = Self.conteudo(it.origem, s), !q.isEmpty else { itens[i].estado = .sumiu; return }
            let longe = q.map { it.origem + "/" + $0.0 }.filter { LinksDoJob.estado($0) == .nuvem }
            if !longe.isEmpty {
                itens[i].estado = .nuvem
                if longe.allSatisfy(Nuvem.remota) { copiar(i, &r); if itens[i].estado == .erro { itens[i].estado = .nuvem } }
                return
            }
        }
        guard temCopia else { copiar(i, &r); return }
        if it.trocado { return }   // já editado na cópia: o original virou sobra
        // cópia só na nuvem ("somente online"): não dá para comparar o conteúdo, e ela continua valendo
        if LinksDoJob.estado(destino) == .nuvem || (Self.conteudo(destino) ?? []).contains(where: { LinksDoJob.estado(destino + "/" + $0.0) == .nuvem }) { itens[i].estado = .copiado; return }
        let mo = Self.marcaDe(it.origem, it.serie), mc = Self.marcaDe(destino)
        if mo == it.origemMarca && mc == it.copiaMarca { itens[i].estado = .copiado; return }
        guard let ho = mo == it.origemMarca ? it.origemDigital : Self.digital(it.origem, it.serie), let hc = mc == it.copiaMarca ? it.digital : Self.digital(destino) else { return }
        let origemMudou = ho != it.origemDigital, copiaMudou = hc != it.digital
        switch (origemMudou, copiaMudou) {
        case (true, true) where ho != hc: itens[i].estado = .conflito
        case (true, false):
            guard arquivar(destino, frente: it.frente) else { itens[i].estado = .erro; return }
            itens[i].copia = ""
            copiar(i, &r, nome: it.copia)
        default:   // só a cópia mudou, ou os dois ficaram iguais, ou só a data mudou
            itens[i].estado = .copiado
            if !copiaMudou || ho == hc { itens[i].digital = hc; itens[i].origemDigital = ho; itens[i].origemMarca = mo; itens[i].copiaMarca = mc }
        }
    }

    // MARK: - Cópia

    private mutating func copiar(_ i: Int, _ r: inout Resumo, nome: String? = nil) {
        let it = itens[i], origem = it.origem
        guard let tam = Self.tamanho(origem, it.serie) else { itens[i].estado = .erro; return }
        itens[i].tamanho = tam
        if tam > limite && !it.liberado { itens[i].estado = .grande; return }
        let pasta = raiz + "/" + it.frente + "/_links"
        let temp = pasta + "/.tempo-" + UUID().uuidString
        itens[i].estado = .erro
        do {
            try fm.createDirectory(atPath: pasta, withIntermediateDirectories: true)
            if let livre = (try? fm.attributesOfFileSystem(forPath: pasta))?[.systemFreeSize] as? NSNumber, livre.int64Value < Int64(tam) + 2_000_000_000 { return }
            let antes = Self.marcaDe(origem, it.serie)
            // "somente online" do Dropbox: baixa direto para a cópia, já conferida; o original continua só na nuvem
            let daNuvem = it.serie == nil ? Nuvem.remota(origem) : (Self.conteudo(origem, it.serie) ?? []).contains { Nuvem.remota(origem + "/" + $0.0) }
            var h = ""
            if !daNuvem { guard let x = Self.digital(origem, it.serie) else { return }; h = x }
            defer { try? fm.removeItem(atPath: temp) }   // só a cópia provisória, se algo falhar no meio
            // a data vai junto: é ela que decide qual repetido é o antigo
            func levar(_ de: String, _ para: String) throws {
                if Nuvem.remota(de) { guard Nuvem.baixarDoDropbox(de, para: para) != nil else { throw CocoaError(.fileReadUnknown) } } else { try fm.copyItem(atPath: de, toPath: para) }
                try? fm.setAttributes([.modificationDate: Self.data(de)], ofItemAtPath: para)
            }
            if let s = it.serie {
                try fm.createDirectory(atPath: temp, withIntermediateDirectories: false)
                for (q, _, _) in Self.conteudo(origem, s) ?? [] { try levar(origem + "/" + q, temp + "/" + q) }
            } else { try levar(origem, temp) }
            // o original mudou durante a cópia (ainda salvando ou sincronizando): fica para a próxima varredura
            guard Self.marcaDe(origem, it.serie) == antes, let ht = Self.digital(temp), daNuvem || ht == h else { return }
            h = ht
            let final = reservar(nome ?? nomeDaCopia(it), pasta: pasta, digital: h, data: Self.data(origem, it.serie))
            let destino = pasta + "/" + final.nome
            if !final.igual { try fm.moveItem(atPath: temp, toPath: destino) }
            var st = stat(); stat(origem, &st)
            itens[i].copia = final.nome; itens[i].digital = h; itens[i].origemDigital = h; itens[i].origemMarca = antes; itens[i].copiaMarca = Self.marcaDe(destino)
            itens[i].ino = String(st.st_ino); itens[i].em = ISO8601DateFormatter().string(from: Date()); itens[i].estado = .copiado
            if nome == nil { r.copiados.append(final.nome) } else { r.atualizados.append(final.nome) }
        } catch { itens[i].estado = .erro }
    }

    /// Sequência: o nome da pasta dela, se ela só tem os quadros; numa pasta com outras coisas (Downloads), o começo do nome dos quadros.
    private func nomeDaCopia(_ it: Item) -> String {
        let nome = (it.origem as NSString).lastPathComponent
        guard let s = it.serie, let soltos = try? fm.contentsOfDirectory(atPath: it.origem), soltos.contains(where: { !$0.hasPrefix(".") && !s.tem($0) }) else { return nome }
        let n = s.inicio.trimmingCharacters(in: CharacterSet(charactersIn: " _-."))
        return n.isEmpty ? "Sequência" : n
    }

    /// Nome livre na _links. Conteúdo igual: usa o que já está lá. Diferente: o mais recente fica com o nome e o antigo ganha
    /// " (Repetido Antigo 01)". Só renomeia cópia feita pelo Tempo e que nenhum arquivo usa ainda.
    private mutating func reservar(_ nome: String, pasta: String, digital h: String, data: Date) -> (nome: String, igual: Bool) {
        let alvo = pasta + "/" + nome
        guard fm.fileExists(atPath: alvo) else { return (nome, false) }
        if Self.digital(alvo) == h { return (nome, true) }
        let frente = ((pasta as NSString).deletingLastPathComponent as NSString).lastPathComponent
        let donos = itens.indices.filter { itens[$0].frente == frente && Self.chave(itens[$0].copia) == Self.chave(nome) }
        let podeRenomear = !donos.isEmpty && donos.allSatisfy { !itens[$0].trocado } && Self.data(alvo) < data
        // um repetido de antes pode ter o mesmo conteúdo
        for n in 1...99 { let x = repetido(nome, n); if fm.fileExists(atPath: pasta + "/" + x), Self.digital(pasta + "/" + x) == h { return (x, true) } }
        let livre = (1...999).map { repetido(nome, $0) }.first { !fm.fileExists(atPath: pasta + "/" + $0) } ?? UUID().uuidString + " " + nome
        if podeRenomear, (try? fm.moveItem(atPath: alvo, toPath: pasta + "/" + livre)) != nil {
            donos.forEach { itens[$0].copia = livre }
            return (nome, false)
        }
        return (livre, false)
    }
    private func repetido(_ nome: String, _ n: Int) -> String {
        let e = (nome as NSString).pathExtension, b = (nome as NSString).deletingPathExtension
        return b + String(format: " (Repetido Antigo %02d)", n) + (e.isEmpty ? "" : "." + e)
    }

    /// Guarda a versão anterior da cópia na _arquivado da frente, com a data dela no nome.
    private func arquivar(_ path: String, frente: String) -> Bool {
        let pasta = raiz + "/" + frente + "/_arquivado", nome = (path as NSString).lastPathComponent
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd HH'h'mm"
        let e = (nome as NSString).pathExtension, base = (nome as NSString).deletingPathExtension + " (até " + f.string(from: Self.data(path)) + ")"
        try? fm.createDirectory(atPath: pasta, withIntermediateDirectories: true)
        for n in 1...99 {
            let alvo = pasta + "/" + base + (n > 1 ? " \(n)" : "") + (e.isEmpty ? "" : "." + e)
            if !fm.fileExists(atPath: alvo) { return (try? fm.moveItem(atPath: path, toPath: alvo)) != nil }
        }
        return false
    }

    /// Resposta do Tulio quando os dois lados mudaram. A versão que perde vai para a _arquivado, nunca é apagada.
    mutating func resolver(origem: String, frente: String, serie: LinksDoJob.Serie? = nil, valeOriginal: Bool) {
        guard let i = itens.firstIndex(where: { $0.frente == frente && $0.origem == origem && $0.serie == serie && $0.estado == .conflito }) else { return }
        let it = itens[i], destino = caminhoDaCopia(it)
        if valeOriginal {
            guard arquivar(destino, frente: frente) else { return }
            itens[i].copia = ""
            var r = Resumo(); copiar(i, &r, nome: it.copia)
        } else {
            // vale a cópia: os dois lados como estão agora viram o ponto de partida
            guard let hc = Self.digital(destino), let ho = Self.digital(origem, serie) else { return }
            itens[i].digital = hc; itens[i].origemDigital = ho
            itens[i].copiaMarca = Self.marcaDe(destino); itens[i].origemMarca = Self.marcaDe(origem, serie); itens[i].estado = .copiado
        }
    }

    // MARK: - Arquivos

    func caminhoDaCopia(_ it: Item) -> String { raiz + "/" + it.frente + "/_links/" + it.copia }

    /// Arquivos abertos da frente; pastas que começam com _ (_links, _arquivado) e auto-save ficam de fora.
    private func abertos(_ pasta: String) -> [String] {
        guard let e = fm.enumerator(atPath: pasta) else { return [] }
        var r: [String] = []
        while let rel = e.nextObject() as? String {
            let nome = (rel as NSString).lastPathComponent
            if e.fileAttributes?[.type] as? FileAttributeType == .typeDirectory {
                if nome.hasPrefix("_") || nome.hasPrefix(".") || nome.lowercased().contains("auto-save") || nome.hasSuffix(".aep_AME") { e.skipDescendants() }
            } else if !nome.hasPrefix("."), !nome.hasPrefix("~"), LinksDoJob.extensoes.contains((nome as NSString).pathExtension.lowercased()) { r.append(pasta + "/" + rel) }
        }
        return r.sorted()
    }

    private func dentro(_ p: String, _ pasta: String) -> Bool { let a = Self.chave(p), b = Self.chave(pasta); return a == b || a.hasPrefix(b + "/") }
    static func chave(_ p: String) -> String { p.precomposedStringWithCanonicalMapping.lowercased() }

    private static func data(_ p: String, _ s: LinksDoJob.Serie? = nil) -> Date {
        if let c = conteudo(p, s) { return Date(timeIntervalSince1970: Double(c.map { $0.2 }.max() ?? 0)) }
        return (try? FileManager.default.attributesOfItem(atPath: p))?[.modificationDate] as? Date ?? .distantPast
    }

    /// Conteúdo de uma pasta, em ordem: caminho relativo, tamanho e data. Com série, só os quadros soltos dela. nil se não for pasta.
    private static func conteudo(_ p: String, _ s: LinksDoJob.Serie? = nil) -> [(String, Int, Int)]? {
        var dir: ObjCBool = false
        guard FileManager.default.fileExists(atPath: p, isDirectory: &dir), dir.boolValue, let e = FileManager.default.enumerator(atPath: p) else { return nil }
        var r: [(String, Int, Int)] = []
        while let rel = e.nextObject() as? String {
            if let s = s {   // não desce nas subpastas: a Downloads pode ter milhares de arquivos
                if e.fileAttributes?[.type] as? FileAttributeType == .typeDirectory { e.skipDescendants(); continue }
                guard s.tem(rel) else { continue }
            }
            guard let a = e.fileAttributes, a[.type] as? FileAttributeType == .typeRegular, (rel as NSString).lastPathComponent != ".DS_Store" else { continue }
            r.append((rel, (a[.size] as? NSNumber)?.intValue ?? 0, Int((a[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0)))
        }
        return r.sorted { $0.0 < $1.0 }
    }
    static func tamanho(_ p: String, _ s: LinksDoJob.Serie? = nil) -> Int? {
        if let c = conteudo(p, s) {
            // quadros "somente online": pergunta à nuvem o tamanho de até 8, espalhados, e estima o resto pela média
            let longe = c.filter { $0.1 == 0 && LinksDoJob.soNoDropbox(p + "/" + $0.0) }, passo = max(1, longe.count / 8)
            let vistos = stride(from: 0, to: longe.count, by: passo).map { Nuvem.tamanho(p + "/" + longe[$0].0) }
            if vistos.contains(where: { $0 == nil }) { return nil }
            return c.reduce(0) { $0 + $1.1 } + (vistos.isEmpty ? 0 : vistos.reduce(0) { $0 + ($1 ?? 0) } / vistos.count * longe.count)
        }
        if LinksDoJob.soNoDropbox(p), LinksDoJob.estado(p) == .nuvem { return Nuvem.tamanho(p) }
        return ((try? FileManager.default.attributesOfItem(atPath: p))?[.size] as? NSNumber)?.intValue
    }
    /// Tamanho e data: conferência rápida, para só calcular a impressão digital quando algo parece ter mudado.
    static func marcaDe(_ p: String, _ s: LinksDoJob.Serie? = nil) -> String {
        if let c = conteudo(p, s) { return "\(c.count):\(c.reduce(0) { $0 + $1.1 }):\(c.map { $0.2 }.max() ?? 0)" }
        guard let a = try? FileManager.default.attributesOfItem(atPath: p) else { return "" }
        return "\((a[.size] as? NSNumber)?.intValue ?? 0):\(Int(((a[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0) * 1000))"
    }
    /// SHA-256 do conteúdo. nil se não deu para ler tudo.
    static func digital(_ p: String, _ s: LinksDoJob.Serie? = nil) -> String? {
        var h = SHA256()
        if let c = conteudo(p, s) {
            for (rel, _, _) in c { h.update(data: Data((rel.precomposedStringWithCanonicalMapping + "\0").utf8)); guard somar(p + "/" + rel, &h) else { return nil } }
        } else if !somar(p, &h) { return nil }
        return h.finalize().map { String(format: "%02x", $0) }.joined()
    }
    private static func somar(_ p: String, _ h: inout SHA256) -> Bool {
        guard let f = FileHandle(forReadingAtPath: p) else { return false }
        defer { try? f.close() }
        while true {
            var fim = false, ok = true
            autoreleasepool {
                do { if let d = try f.read(upToCount: 4 << 20), !d.isEmpty { h.update(data: d) } else { fim = true } } catch { ok = false }
            }
            if !ok { return false }
            if fim { return true }
        }
    }
}
