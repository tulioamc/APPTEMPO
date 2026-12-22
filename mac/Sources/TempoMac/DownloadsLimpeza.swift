import Foundation
#if os(macOS)
import AppKit
import CoreServices
#endif

/// Limpeza da Downloads (js/downloads-limpeza.js). Diz o que está lá há mais de 45 dias sem uso, abertura nem link, e
/// manda para a Lixeira só o que o site pedir e que, conferido de novo na hora, continue parado.
/// Só imagens, vídeos e arquivos de design; nunca PDF, nota, extrato ou nome de documento pessoal. Nada é apagado de vez.
struct DownloadsLimpeza {
    /// Datas que o macOS guarda. A de modificação sozinha não serve: baixado de zip vem com 1980 ou com a data do autor.
    struct Datas { var chegou: Date?; var criado: Date?; var mudou: Date?; var aberto: Date? }
    struct Item { let path: String; let ino: String; let tamanho: Int; let tipo: String; var ultimo: Date; let chegou: Date
        var dados: [String: Any] { ["path": path, "ino": ino, "tam": tamanho, "tipo": tipo, "ult": ultimo.timeIntervalSince1970 * 1000] }
    }
    struct Uso { let path: String; let chegou: Date; var por: [String] }
    struct Resultado {
        var candidatos: [Item] = [], uso: [Uso] = []
        var conferidos = 0, maisAntigo: Item?, comLink = 0, lidos = 0
        var pendentes: [String] = []     // arquivos de criação que não deu para ler e podem usar algo da Downloads
        var segurados = 0                // parados, mas mantidos por causa dos pendentes
        var feitos: [Item] = [], falhas: [String] = []
        var erro: String?
    }
    /// links: caminho, ou caminho + começo e fim do nome dos quadros (separados por \0) numa sequência de imagens.
    private struct Lido: Codable { var marca: String; var links: [String]; var v: Int? }
    private static let leitura = 2   // sobe quando a leitura dos links muda: relê tudo uma vez

    let downloads: String
    let cache: String
    var dias = 45
    var diasUso = 30
    var agora = Date()
    /// Arquivos de criação deste Mac (PSD, AI, AEP…). nil = não deu para procurar: sem isso nada sai.
    var criacao: () -> [String]?
    var datas: (String) -> Datas
    var lixeira: (String) -> Bool

    // MARK: - O que pode sair

    static let imagens: Set<String> = ["png", "jpg", "jpeg", "webp", "gif", "tif", "tiff", "heic", "heif", "bmp", "avif", "exr", "hdr", "tga", "cr2", "cr3", "nef", "arw", "dng"]
    static let videos: Set<String> = ["mp4", "mov", "m4v", "avi", "mkv", "webm", "mxf", "mpg", "mpeg"]
    static let design: Set<String> = ["psd", "psb", "ai", "eps", "svg", "aep", "aepx", "prproj", "indd", "idml", "c4d", "fig", "sketch", "xd"]

    static func tipo(_ path: String) -> String? {
        let e = (path as NSString).pathExtension.lowercased()
        return imagens.contains(e) ? "imagem" : videos.contains(e) ? "vídeo" : design.contains(e) ? "design" : nil
    }

    private static let palavras: Set<String> = ["comprovante", "comprovantes", "recibo", "recibos", "boleto", "boletos", "fatura", "faturas", "extrato", "extratos", "nf", "nfe", "nfse", "danfe",
        "contrato", "contratos", "rg", "cpf", "cnh", "cnpj", "passaporte", "certidao", "laudo", "laudos", "exame", "exames", "atestado", "carteirinha", "vacina", "vacinas", "holerite", "irpf",
        "pix", "assinado", "assinada", "documento", "documentos", "procuracao", "declaracao", "diploma", "curriculo", "orcamento", "pagamento", "orders", "invoice", "receipt", "passport"]
    /// Nome (do arquivo ou de uma pasta acima dele, dentro da Downloads) que parece documento pessoal ou financeiro.
    static func pessoal(_ relativo: String) -> Bool {
        let t = relativo.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "pt_BR")).lowercased()
        let p = t.split { !$0.isLetter && !$0.isNumber }.map(String.init)
        if p.contains(where: { palavras.contains($0) }) { return true }
        let junto = " " + p.joined(separator: " ") + " "
        return [" nota fiscal ", " notas fiscais ", " imposto de renda ", " carteira de identidade ", " receita medica ", " titulo de eleitor "].contains { junto.contains($0) }
    }

    // MARK: - Conferência

    /// limpar: o que a lista mostrada pede para sair (caminho e número no disco). usados: arquivos vistos em uso pelo Tempo.
    func varrer(usados: [String: Date] = [:], limpar: [(path: String, ino: String)] = []) -> Resultado {
        var r = Resultado()
        let fm = FileManager.default
        guard (try? fm.contentsOfDirectory(atPath: downloads)) != nil else { r.erro = "sem-acesso"; return r }
        guard let achados = criacao() else { r.erro = "sem-busca"; return r }

        // 1. tudo que está na Downloads, com a última vez que serviu para alguma coisa
        let uso = Dictionary(usados.map { (Self.chave($0.key), $0.value) }, uniquingKeysWith: max)
        var itens: [String: Item] = [:], pastas: [String: Date] = [:]
        for p in arquivos() {
            let d = datas(p)
            var st = stat()
            guard lstat(p, &st) == 0 else { continue }
            let chegou = min(d.chegou ?? d.criado ?? agora, agora)
            var ult = [d.chegou, d.criado, d.mudou, d.aberto, uso[Self.chave(p)]].compactMap { $0 }.map { min($0, agora) }.max() ?? agora
            // pasta guardada há pouco conta para tudo que está nela
            var pai = (p as NSString).deletingLastPathComponent
            while pai.count > downloads.count {
                let dp = pastas[pai] ?? datas(pai).chegou ?? .distantPast
                pastas[pai] = dp
                ult = max(ult, min(dp, agora))
                pai = (pai as NSString).deletingLastPathComponent
            }
            itens[Self.chave(p)] = Item(path: p, ino: String(st.st_ino), tamanho: Int(st.st_size), tipo: Self.tipo(p) ?? "outro", ultimo: ult, chegou: chegou)
        }

        // 2. quem usa cada um: os links de todos os arquivos de criação, dentro e fora da Downloads
        var todos: [String] = [], vistos = Set<String>()
        for p in achados + itens.values.map({ $0.path }).sorted() where LinksDoJob.extensoes.contains((p as NSString).pathExtension.lowercased()) && !p.contains("/.Trash") {
            if vistos.insert(Self.chave(p)).inserted { todos.append(p) }
        }
        let (links, pendentes) = lerLinks(todos, &r)
        var fora: [String: [String]] = [:]                 // item → arquivos de fora da Downloads que o usam
        var dentro: [(de: String, para: String)] = []      // um arquivo da Downloads que usa outro
        for (arq, ls) in links {
            let doArq = Self.chave(arq), ehDaqui = itens[doArq] != nil
            var st = stat()
            let salvo = stat(arq, &st) == 0 ? datas(arq).mudou ?? agora : agora
            for l in ls {
                let partes = l.components(separatedBy: "\0"), l = partes[0]
                let serie = partes.count == 3 ? LinksDoJob.Serie(inicio: partes[1], fim: partes[2]) : nil
                let k = Self.chave(l.hasSuffix("/") ? String(l.dropLast()) : l)
                // Sequência de imagens: o After guarda só a pasta, que pode ser a própria Downloads. Valem os quadros da
                // série; sem o nome dela, as imagens soltas que já estavam lá quando o arquivo foi salvo pela última vez.
                let alvos = itens[k] != nil ? [k] : itens.filter { q, it in
                    guard (q as NSString).deletingLastPathComponent == k else { return false }
                    return serie?.tem((it.path as NSString).lastPathComponent) ?? (it.tipo == "imagem" && it.chegou <= salvo)
                }.map { $0.key }
                for a in alvos where a != doArq { if ehDaqui { dentro.append((doArq, a)) } else { fora[a, default: []].append(arq) } }
            }
        }
        // o que um arquivo da Downloads usa vale tanto quanto ele: em uso lá fora, ou parado desde a mesma data
        var mudou = true
        while mudou {
            mudou = false
            for (de, para) in dentro {
                guard let a = itens[de], let b = itens[para] else { continue }
                if a.ultimo > b.ultimo { itens[para]!.ultimo = a.ultimo; mudou = true }
                let faltam = (fora[de] ?? []).filter { !(fora[para] ?? []).contains($0) }
                if !faltam.isEmpty { fora[para, default: []] += faltam; mudou = true }
            }
        }
        r.comLink = fora.count
        r.pendentes = pendentes.map { $0.path }.sorted()

        // 3. parado há mais de 45 dias e sem link
        let corte = agora.addingTimeInterval(-Double(dias) * 86400)
        for (k, it) in itens {
            let rel = String(it.path.dropFirst(downloads.count + 1))
            guard it.tipo != "outro", !Self.pessoal(rel) else { continue }
            r.conferidos += 1
            guard fora[k] == nil else { continue }
            if it.ultimo < (r.maisAntigo?.ultimo ?? .distantFuture) { r.maisAntigo = it }
            guard it.ultimo < corte else { continue }
            // um arquivo que não deu para ler e foi salvo depois que este chegou pode estar usando ele
            if pendentes.contains(where: { $0.mudou >= it.chegou }) { r.segurados += 1; continue }
            r.candidatos.append(it)
        }
        r.candidatos.sort { ($0.ultimo, $0.path) < ($1.ultimo, $1.path) }
        let corteUso = agora.addingTimeInterval(-Double(diasUso) * 86400)
        // salvamento automático protege da Lixeira, mas não conta como trabalho para organizar
        r.uso = fora.mapValues { $0.filter { !$0.lowercased().contains("auto-save") } }.filter { !$0.value.isEmpty }.compactMap { k, por in itens[k].flatMap { $0.chegou < corteUso ? Uso(path: $0.path, chegou: $0.chegou, por: Array(Set(por)).sorted()) : nil } }.sorted { $0.path < $1.path }

        // 4. só sai o que estava na lista mostrada e continua parado agora
        if !limpar.isEmpty {
            let pedidos = Dictionary(limpar.map { (Self.chave($0.path), $0.ino) }, uniquingKeysWith: { a, _ in a })
            for it in r.candidatos where pedidos[Self.chave(it.path)] == it.ino {
                if lixeira(it.path) { r.feitos.append(it) } else { r.falhas.append(it.path) }
            }
            let foram = Set(r.feitos.map { $0.path })
            r.candidatos.removeAll { foram.contains($0.path) }
            pastasVazias(r.feitos.map { $0.path })
        }
        return r
    }

    /// Arquivos comuns da Downloads, em todas as pastas. Escondidos, atalhos e pacotes (.app) ficam de fora.
    private func arquivos() -> [String] {
        guard let e = FileManager.default.enumerator(at: URL(fileURLWithPath: downloads), includingPropertiesForKeys: [.isRegularFileKey], options: [.skipsHiddenFiles, .skipsPackageDescendants]) else { return [] }
        var r: [String] = []
        for case let u as URL in e where (try? u.resourceValues(forKeys: [.isRegularFileKey]))?.isRegularFile == true { r.append(u.path) }
        return r
    }

    /// Arquivos de criação que só estão na nuvem, nas pastas dos projetos novos: baixar é o único jeito de ler os links deles.
    /// Do menor para o maior, até o limite. _arquivado e auto-save não entram.
    static func paraBaixar(_ pastas: [String], limite: Int, naNuvem: (String) -> Bool = { LinksDoJob.estado($0) == .nuvem }) -> [(path: String, tamanho: Int)] {
        var r: [(path: String, tamanho: Int)] = []
        for p in pastas {
            guard let e = FileManager.default.enumerator(atPath: p) else { continue }
            while let rel = e.nextObject() as? String {
                let nome = (rel as NSString).lastPathComponent
                if e.fileAttributes?[.type] as? FileAttributeType == .typeDirectory {
                    if nome == "_arquivado" || nome.hasPrefix(".") || nome.lowercased().contains("auto-save") { e.skipDescendants() }
                } else if !nome.hasPrefix("."), !nome.hasPrefix("~"), LinksDoJob.extensoes.contains((nome as NSString).pathExtension.lowercased()), naNuvem(p + "/" + rel) {
                    r.append((p + "/" + rel, (e.fileAttributes?[.size] as? NSNumber)?.intValue ?? 0))
                }
            }
        }
        var soma = 0
        return r.sorted { ($0.tamanho, $0.path) < ($1.tamanho, $1.path) }.filter { soma += $0.tamanho; return soma <= limite }
    }

    /// Links para dentro da Downloads. Guarda o que já leu: só relê o arquivo que mudou, e lembra dos que agora só estão na nuvem.
    private func lerLinks(_ todos: [String], _ r: inout Resultado) -> ([String: [String]], [(path: String, mudou: Date)]) {
        let antes = (try? Data(contentsOf: URL(fileURLWithPath: cache))).flatMap { try? JSONDecoder().decode([String: Lido].self, from: $0) } ?? [:]
        var depois: [String: Lido] = [:], links: [String: [String]] = [:], pendentes: [(path: String, mudou: Date)] = []
        let raiz = Self.chave(downloads)
        for p in todos {
            autoreleasepool {
                var st = stat()
                guard stat(p, &st) == 0 else { return }
                let marca = LinksCopia.marcaDe(p)
                if let a = antes[p], a.marca == marca, a.v == Self.leitura { depois[p] = a; links[p] = a.links; return }
                if LinksDoJob.estado(p) == .ok, let ls = LinksDoJob.detalhes(em: p) {
                    let meus = ls.filter { let k = Self.chave($0.path); return k == raiz || k.hasPrefix(raiz + "/") }.map { x in x.serie.map { x.path + "\0" + $0.inicio + "\0" + $0.fim } ?? x.path }
                    depois[p] = Lido(marca: marca, links: meus, v: Self.leitura); links[p] = meus; r.lidos += 1
                    return
                }
                // não leu: vale o que ele usava antes; se foi aberto neste Mac, os links de agora são desconhecidos
                if let a = antes[p] { depois[p] = a; links[p] = a.links }
                let d = datas(p)
                if d.aberto != nil { pendentes.append((p, d.mudou ?? agora)) }
            }
        }
        // num HD desligado o arquivo continua usando o que usava
        for (p, a) in antes where depois[p] == nil && LinksDoJob.estado(p) == .fora { depois[p] = a; links[p] = a.links }
        if let d = try? JSONEncoder().encode(depois) {
            try? FileManager.default.createDirectory(atPath: (cache as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
            try? d.write(to: URL(fileURLWithPath: cache), options: .atomic)
        }
        return (links, pendentes)
    }

    /// Pasta que ficou sem nada por causa da limpeza também vai para a Lixeira.
    private func pastasVazias(_ saiu: [String]) {
        var pastas = Set(saiu.map { ($0 as NSString).deletingLastPathComponent })
        while let p = pastas.max(by: { $0.count < $1.count }) {
            pastas.remove(p)
            guard p.count > downloads.count, let c = try? FileManager.default.contentsOfDirectory(atPath: p), c.allSatisfy({ $0 == ".DS_Store" }), lixeira(p) else { continue }
            pastas.insert((p as NSString).deletingLastPathComponent)
        }
    }

    static func chave(_ p: String) -> String { p.precomposedStringWithCanonicalMapping.lowercased() }
}

#if os(macOS)
extension DownloadsLimpeza {
    /// pastas: as dos jobs (olhadas por inteiro) e as usadas nas últimas sessões; o resto do Mac vem da busca do Spotlight.
    static func doMac(jobs: [String], pastas: [String]) -> DownloadsLimpeza {
        let casa = FileManager.default.homeDirectoryForCurrentUser.path
        return DownloadsLimpeza(downloads: casa + "/Downloads", cache: casa + "/Library/Application Support/Tempo/downloads-links.json",
                                criacao: { procurar(jobs: jobs, pastas: pastas) }, datas: datasDoMac, lixeira: { p in
            (try? FileManager.default.trashItem(at: URL(fileURLWithPath: p), resultingItemURL: nil)) != nil
        })
    }

    private static func datasDoMac(_ p: String) -> Datas {
        let v = try? URL(fileURLWithPath: p).resourceValues(forKeys: [.addedToDirectoryDateKey, .creationDateKey, .contentModificationDateKey])
        var d = Datas(chegou: v?.addedToDirectoryDate, criado: v?.creationDate, mudou: v?.contentModificationDate, aberto: nil)
        // "Última abertura" do Finder: fica no próprio arquivo; o Spotlight é a segunda fonte
        var t = timespec()
        if getxattr(p, "com.apple.lastuseddate#PS", &t, MemoryLayout<timespec>.size, 0, 0) == MemoryLayout<timespec>.size, t.tv_sec > 0 {
            d.aberto = Date(timeIntervalSince1970: Double(t.tv_sec))
        }
        if let m = MDItemCreate(kCFAllocatorDefault, p as CFString), let u = MDItemCopyAttribute(m, kMDItemLastUsedDate) as? Date { d.aberto = max(d.aberto ?? u, u) }
        return d
    }

    private static func procurar(jobs: [String], pastas: [String]) -> [String]? {
        let p = Process(), saida = Pipe()
        p.executableURL = URL(fileURLWithPath: "/usr/bin/mdfind")
        p.arguments = ["-0", LinksDoJob.extensoes.sorted().map { "kMDItemFSName == \"*.\($0)\"c" }.joined(separator: " || ")]
        p.standardOutput = saida; p.standardError = FileHandle.nullDevice
        guard (try? p.run()) != nil else { return nil }
        let d = saida.fileHandleForReading.readDataToEndOfFile()
        p.waitUntilExit()
        var r = String(decoding: d, as: UTF8.self).split(separator: "\0").map(String.init)
        // busca vazia num Mac de designer = Spotlight desligado ou refazendo o índice: melhor não concluir nada
        guard p.terminationStatus == 0, !r.isEmpty else { return nil }
        let fm = FileManager.default
        for j in jobs {
            guard let e = fm.enumerator(atPath: j) else { continue }
            while let rel = e.nextObject() as? String { if LinksDoJob.extensoes.contains((rel as NSString).pathExtension.lowercased()) { r.append(j + "/" + rel) } }
        }
        for f in pastas {
            for n in (try? fm.contentsOfDirectory(atPath: f)) ?? [] where LinksDoJob.extensoes.contains((n as NSString).pathExtension.lowercased()) { r.append(f + "/" + n) }
        }
        return r
    }

    private static let porDia = 3_000_000_000, sobraNoDisco = 30_000_000_000
    /// Baixa o que falta nos projetos novos. Ler um byte faz a nuvem trazer o arquivo inteiro; sem internet, desiste no primeiro.
    private static func baixar(_ pastas: [String]) -> Int {
        let hoje = Int(Date().timeIntervalSince1970 / 86400), chave = "downloadsBaixado"
        let antes = UserDefaults.standard.array(forKey: chave) as? [Int] ?? []
        var usado = antes.count == 2 && antes[0] == hoje ? antes[1] : 0, n = 0
        for (p, tam) in paraBaixar(pastas, limite: porDia - usado) {
            let livre = (try? FileManager.default.attributesOfFileSystem(forPath: p))?[.systemFreeSize] as? NSNumber
            guard (livre?.intValue ?? 0) > tam + sobraNoDisco else { break }
            let fim = DispatchSemaphore(value: 0)
            DispatchQueue.global(qos: .utility).async {
                if let f = FileHandle(forReadingAtPath: p) { _ = try? f.read(upToCount: 1); try? f.close() }
                fim.signal()
            }
            guard fim.wait(timeout: .now() + 600) == .success, LinksDoJob.estado(p) == .ok else { break }
            usado += tam; n += 1
            UserDefaults.standard.set([hoje, usado], forKey: chave)
        }
        return n
    }

    /// Resposta para o site (TempoBridge.downloadsVarridos).
    static func responder(_ d: [String: Any]) -> [String: Any] {
        let iso = ISO8601DateFormatter(); iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let usados = ((d["usados"] as? [String: String]) ?? [:]).compactMapValues { iso.date(from: $0) }
        let limpar = ((d["limpar"] as? [[String: Any]]) ?? []).compactMap { x -> (path: String, ino: String)? in
            guard let p = x["path"] as? String, let i = x["ino"] as? String else { return nil }
            return (p, i)
        }
        let baixados = baixar((d["novos"] as? [String]) ?? [])
        let r = doMac(jobs: (d["jobs"] as? [String]) ?? [], pastas: (d["pastas"] as? [String]) ?? []).varrer(usados: usados, limpar: limpar)
        if let e = r.erro { return ["erro": e] }
        var s: [String: Any] = ["candidatos": r.candidatos.prefix(1500).map { $0.dados }, "conferidos": r.conferidos, "comLink": r.comLink, "lidos": r.lidos, "baixados": baixados,
                                "pendentes": r.pendentes.count, "pendentesEx": Array(r.pendentes.prefix(20)), "segurados": r.segurados,
                                "feitos": r.feitos.map { $0.dados }, "falhas": r.falhas,
                                "uso": r.uso.prefix(500).map { ["path": $0.path, "chegou": $0.chegou.timeIntervalSince1970 * 1000, "por": Array($0.por.prefix(5))] as [String: Any] }]
        if let m = r.maisAntigo { s["maisAntigo"] = m.dados }
        return s
    }
}
#endif
