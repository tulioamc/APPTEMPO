import Foundation

/// Links usados por um arquivo de criação, lidos sem abrir o programa. Só leitura: nada é gravado aqui.
/// PSD/PSB (objetos inteligentes vinculados), AI e INDD (lista de links do XMP), AEP, PRPROJ e C4D.
enum LinksDoJob {
    struct Link { let path: String; let de: String; let nivel: Int; let estado: Estado; var serie: Serie? = nil }
    /// Sequência de imagens: o After guarda a pasta e o começo e o fim do nome dos quadros (o meio é o número).
    /// A pasta pode ser a Downloads inteira: só os quadros da série são o link, nunca o resto da pasta.
    struct Serie: Codable, Hashable {
        let inicio: String, fim: String
        var nomes: [String]? = nil   // numeração com falhas: o After guarda o nome de cada quadro, e valem só esses
        static func == (a: Serie, b: Serie) -> Bool { a.inicio == b.inicio && a.fim == b.fim }   // quadro a mais ou a menos não vira outra série
        func hash(into h: inout Hasher) { h.combine(inicio); h.combine(fim) }
        /// Série a partir da lista de quadros. nil se a lista estiver vazia.
        init?(lista: [String]) {
            guard let n = lista.first else { return nil }
            let e = (n as NSString).pathExtension
            var base = Substring((n as NSString).deletingPathExtension)
            while let c = base.last, ("0"..."9").contains(c) { base = base.dropLast() }
            self.init(inicio: String(base), fim: e.isEmpty ? "" : "." + e, nomes: lista.map(LinksDoJob.chave))
        }
        init(inicio: String, fim: String, nomes: [String]? = nil) { self.inicio = inicio; self.fim = fim; self.nomes = nomes }
        func tem(_ nome: String) -> Bool {
            if let l = nomes { return l.contains(LinksDoJob.chave(nome)) }
            let n = nome.precomposedStringWithCanonicalMapping.lowercased(), a = inicio.precomposedStringWithCanonicalMapping.lowercased(), z = fim.precomposedStringWithCanonicalMapping.lowercased()
            guard n.count > a.count + z.count, n.hasPrefix(a), n.hasSuffix(z) else { return false }
            return n.dropFirst(a.count).dropLast(z.count).allSatisfy { ("0"..."9").contains($0) }
        }
    }
    /// pasta = sequência de imagens (o After liga a pasta inteira); nuvem = existe, mas não está baixado neste Mac.
    enum Estado: String { case ok, pasta, nuvem, sumiu, fora }

    static let extensoes: Set<String> = ["psd", "psb", "ai", "indd", "aep", "prproj", "c4d"]

    // MARK: - Varredura em todos os níveis

    /// Desce em todos os níveis (um PSD dentro de um AI dentro de um AEP). Cada arquivo é lido uma vez só, então link em círculo não trava.
    static func varrer(_ arquivos: [String], limite: Int = 5000) -> (links: [Link], naoLidos: [String]) {
        var fila = arquivos.map { ($0, 1) }
        var lidos = Set(arquivos.map(chave)), saida: [Link] = [], naoLidos: [String] = []
        var i = 0
        while i < fila.count, saida.count < limite {
            let (arq, nivel) = fila[i]; i += 1
            guard let achados = ler(arq) else { naoLidos.append(arq); continue }
            for (p, serie) in achados {
                let e = estado(p)
                saida.append(Link(path: p, de: arq, nivel: nivel, estado: e, serie: serie))
                if e == .ok || (e == .nuvem && Nuvem.remota(p)), extensoes.contains(ext(p)), lidos.insert(chave(p)).inserted { fila.append((p, nivel + 1)) }
            }
        }
        return (saida, naoLidos)
    }

    /// Links de um arquivo que está no Mac ou, com o Dropbox ligado, só na nuvem: aí lê uma cópia temporária, uma vez por versão.
    static func ler(_ path: String) -> [(path: String, serie: Serie?)]? {
        if estado(path) == .ok { return detalhes(em: path) }
        guard Nuvem.remota(path), Nuvem.valeLer(path, tamanhoNoDropbox(path) ?? 0), ext(path) != "c4d", let versao = atributoDoDropbox(path)?.map({ String(format: "%02x", $0) }).joined() else { return nil }   // o C4D liga pelo nome, a partir da pasta dele
        var guardados = (try? Data(contentsOf: URL(fileURLWithPath: daNuvem))).flatMap { try? JSONDecoder().decode([String: DaNuvem].self, from: $0) } ?? [:]
        if let g = guardados[path], g.versao == versao { return g.links.map { ($0.path, $0.serie) } }
        let t = Nuvem.temporaria(), x = t + "/" + (path as NSString).lastPathComponent
        defer { try? FileManager.default.removeItem(atPath: t) }
        guard Nuvem.baixarDoDropbox(path, para: x) != nil, let l = detalhes(em: x) else { return nil }
        guardados[path] = DaNuvem(versao: versao, links: l.map { DaNuvem.L(path: $0.path, serie: $0.serie) })
        try? FileManager.default.createDirectory(atPath: (daNuvem as NSString).deletingLastPathComponent, withIntermediateDirectories: true)
        try? JSONEncoder().encode(guardados).write(to: URL(fileURLWithPath: daNuvem), options: .atomic)
        return l
    }
    private struct DaNuvem: Codable { struct L: Codable { var path: String; var serie: Serie? }; var versao: String; var links: [L] }
    static var daNuvem = NSHomeDirectory() + "/Library/Application Support/Tempo/links-da-nuvem.json"

    static func estado(_ path: String) -> Estado {
        var st = stat()
        guard stat(path, &st) == 0 else {
            let partes = path.split(separator: "/")
            if partes.first == "Volumes", partes.count > 1, !FileManager.default.fileExists(atPath: "/Volumes/\(partes[1])") { return .fora }
            return .sumiu
        }
        if (st.st_mode & S_IFMT) == S_IFDIR { return .pasta }
        // ler um arquivo que só está na nuvem faria o Mac baixar: fica para quando ele for baixado
        return (st.st_size > 0 && st.st_blocks == 0) || (st.st_size == 0 && tamanhoNoDropbox(path) != nil) ? .nuvem : .ok
    }

    /// Dropbox em ~/… Dropbox (sem ser em CloudStorage): o arquivo "somente online" fica no Mac com 0 bytes e este atributo, que
    /// traz o tamanho de verdade. Ler devolve vazio, sem erro e sem baixar. nil = não é um desses.
    static func tamanhoNoDropbox(_ path: String) -> Int? {
        guard let b = atributoDoDropbox(path) else { return nil }
        return b.count < 12 ? 0 : (0..<8).reduce(0) { $0 | Int(b[4 + $1] & ($1 == 7 ? 0x7f : 0xff)) << (8 * $1) }
    }
    private static func atributoDoDropbox(_ path: String) -> [UInt8]? {
        var b = [UInt8](repeating: 0, count: 256)
        #if os(macOS)
        let n = getxattr(path, "com.dropbox.placeholder", &b, b.count, 0, 0)
        #else
        let n = getxattr(path, "user.com.dropbox.placeholder", &b, b.count)
        #endif
        return n >= 0 ? Array(b[0..<n]) : nil
    }

    private static func ext(_ p: String) -> String { (p as NSString).pathExtension.lowercased() }
    fileprivate static func chave(_ p: String) -> String { p.precomposedStringWithCanonicalMapping.lowercased() }

    // MARK: - Um arquivo

    /// Caminhos dos links diretos do arquivo, sem repetir. nil = não deu para ler.
    static func links(em path: String) -> [String]? {
        var vistos = Set<String>()
        return detalhes(em: path)?.map { $0.path }.filter { vistos.insert(chave($0)).inserted }
    }

    /// Como links(em:), com a série de cada sequência de imagens. A mesma pasta aparece uma vez por série.
    static func detalhes(em path: String) -> [(path: String, serie: Serie?)]? {
        guard let d = try? Data(contentsOf: URL(fileURLWithPath: path), options: .mappedIfSafe) else { return nil }
        var brutos: [String]?, series: [Serie?] = []
        switch ext(path) {
        case "psd", "psb": brutos = psd(d)
        case "ai": brutos = xmp(d) + documentFiles(d)
        case "indd": brutos = xmp(d)
        case "aep": if let r = aep(d) { brutos = r.map { $0.0 }; series = r.map { $0.1 } }
        case "prproj": brutos = premiere(path)
        case "c4d": brutos = c4d(d, pasta: (path as NSString).deletingLastPathComponent)
        default: brutos = nil
        }
        guard let lista = brutos else { return nil }
        var vistos: Set<String> = [chave(path)], r: [(path: String, serie: Serie?)] = []
        for (n, b) in lista.enumerated() {
            let serie = n < series.count ? series[n] : nil
            guard let p = limpar(b), vistos.insert(chave(p) + (serie.map { "\0\($0.inicio)\0\($0.fim)" } ?? "")).inserted else { continue }
            r.append((p, serie))
        }
        return r
    }

    /// Caminho absoluto do Mac, ou nil para o que não é arquivo (biblioteca da Adobe, temporário do programa).
    static func limpar(_ bruto: String) -> String? {
        var p = bruto.trimmingCharacters(in: CharacterSet(charactersIn: "\0\r\n "))
        if p.hasPrefix("file:") {
            p = String(p.dropFirst(5))
            p = p.removingPercentEncoding ?? p
            if p.hasPrefix("//localhost/") { p = String(p.dropFirst(11)) }
        }
        guard p.hasPrefix("/") else { return nil }
        while p.hasPrefix("//") { p.removeFirst() }
        if p.contains("/TemporaryItems/") || p.contains("/var/folders/") { return nil }
        return p
    }

    // MARK: - Bytes

    private static func achar(_ alvo: String, _ b: UnsafeRawBufferPointer, de: Int = 0, ate: Int? = nil) -> Int? {
        let a = Array(alvo.utf8), fim = (ate ?? b.count) - a.count
        guard let base = b.baseAddress, !a.isEmpty else { return nil }
        var i = de
        while i <= fim {
            guard let q = memchr(base + i, Int32(a[0]), fim - i + 1) else { return nil }
            let k = base.distance(to: UnsafeRawPointer(q))
            if memcmp(base + k, a, a.count) == 0 { return k }
            i = k + 1
        }
        return nil
    }
    private static func u32(_ b: UnsafeRawBufferPointer, _ i: Int) -> Int? {
        guard i >= 0, i + 4 <= b.count else { return nil }
        return Int(b[i]) << 24 | Int(b[i + 1]) << 16 | Int(b[i + 2]) << 8 | Int(b[i + 3])
    }
    private static func u64(_ b: UnsafeRawBufferPointer, _ i: Int) -> Int? {
        guard let a = u32(b, i), let c = u32(b, i + 4), a < 0x7fff_ffff else { return nil }
        return a << 32 | c
    }
    private static func texto(_ b: UnsafeRawBufferPointer, _ i: Int, _ n: Int, _ e: String.Encoding = .utf8) -> String? {
        guard i >= 0, n >= 0, i + n <= b.count else { return nil }
        return String(data: Data(b[i..<(i + n)]), encoding: e)
    }

    // MARK: - Photoshop

    /// Anda pela estrutura do arquivo até o bloco lnkE (objetos inteligentes vinculados), sem passar pelos pixels.
    private static func psd(_ d: Data) -> [String]? {
        d.withUnsafeBytes { b -> [String]? in
            guard texto(b, 0, 4, .isoLatin1) == "8BPS", b.count > 34 else { return nil }
            let grande = b[5] == 2
            func tam(_ i: Int) -> Int? { grande ? u64(b, i) : u32(b, i) }
            let L = grande ? 8 : 4
            var i = 26
            for _ in 0..<2 { guard let n = u32(b, i) else { return nil }; i += 4 + n }
            guard let secao = tam(i) else { return nil }
            i += L
            let fim = min(b.count, i + secao)
            guard secao > 0 else { return [] }
            guard let camadas = tam(i) else { return nil }
            i += L + camadas
            guard let mascara = u32(b, i) else { return [] }
            i += 4 + mascara
            let longos: Set<String> = ["LMsk", "Lr16", "Lr32", "Layr", "Mt16", "Mt32", "Mtrn", "Alph", "FMsk", "lnk2", "FEid", "FXid", "PxSD", "lnkE", "lnkD", "lnk3"]
            var r: [String] = []
            while i + 12 <= fim {
                guard let sig = texto(b, i, 4, .isoLatin1), sig == "8BIM" || sig == "8B64", let k = texto(b, i + 4, 4, .isoLatin1) else {
                    i += 1; continue   // sobra de alinhamento entre os blocos
                }
                let longo = sig == "8B64" || (grande && longos.contains(k))
                guard let n = longo ? u64(b, i + 8) : u32(b, i + 8) else { break }
                let ini = i + (longo ? 16 : 12), f = ini + n
                guard f <= b.count else { break }
                if k == "lnkE" { r += vinculados(b, ini, f) }
                i = f
            }
            return r
        }
    }
    private static func vinculados(_ b: UnsafeRawBufferPointer, _ ini: Int, _ fim: Int) -> [String] {
        var i = ini, r: [String] = []
        while i + 12 <= fim, let n = u64(b, i), n > 0, i + 8 + n <= fim {
            let f = i + 8 + n
            for campo in ["fullPathTEXT", "originalPathTEXT"] {
                guard let k = achar(campo, b, de: i, ate: f), let c = u32(b, k + campo.utf8.count), c > 0, k + campo.utf8.count + 4 + c * 2 <= f,
                      let s = texto(b, k + campo.utf8.count + 4, c * 2, .utf16BigEndian), limpar(s) != nil else { continue }
                r.append(s); break
            }
            i = f + (4 - n % 4) % 4
        }
        return r
    }

    // MARK: - Illustrator e InDesign

    /// A lista de links do XMP (xmpMM:Manifest). Os incorporados não entram nela.
    private static func xmp(_ d: Data) -> [String] {
        let trecho: String? = d.withUnsafeBytes { b in
            var ultimo: (Int, Int)?, i = 0   // o InDesign guarda versões antigas do XMP: vale a última
            while let a = achar("<xmpMM:Manifest>", b, de: i), let f = achar("</xmpMM:Manifest>", b, de: a) { ultimo = (a, f); i = f }
            guard let (a, f) = ultimo else { return nil }
            return String(decoding: b[a..<f], as: UTF8.self)
        }
        guard let t = trecho else { return [] }
        return capturar("stRef:(?:filePath|lastURL)(?:=\"([^\"]*)\"|>([^<]*)<)", t).map(semEntidades)
    }
    private static func documentFiles(_ d: Data) -> [String] {
        d.withUnsafeBytes { b in
            guard let a = achar("%%DocumentFiles:", b) else { return [] }
            var r: [String] = [], i = a + 16
            while i < b.count {
                var f = i
                while f < b.count, b[f] != 13, b[f] != 10 { f += 1 }
                if let s = texto(b, i, f - i) ?? texto(b, i, f - i, .isoLatin1) { r.append(s) }
                while f < b.count, b[f] == 13 || b[f] == 10 { f += 1 }
                guard texto(b, f, 3, .isoLatin1) == "%%+" else { break }
                i = f + 3
            }
            return r
        }
    }

    // MARK: - After Effects, Premiere e Cinema 4D

    private static func aep(_ d: Data) -> [(String, Serie?)]? {
        d.withUnsafeBytes { b -> [(String, Serie?)]? in
            guard texto(b, 0, 4, .isoLatin1) == "RIFX" else { return nil }
            // Árvore de blocos: "LIST", tamanho, tipo e os blocos de dentro. Cada arquivo importado é um "Pin ".
            // A fila de render também guarda caminhos (em "LOm "): é a pasta de saída, não um link.
            var r: [(String, Serie?)] = []
            func filhos(_ ini: Int, _ fim: Int, _ ver: (_ nome: String, _ ini: Int, _ fim: Int, _ lista: Bool) -> Void) {
                var i = ini
                while i + 8 <= fim, let nome = texto(b, i, 4, .isoLatin1), let n = u32(b, i + 4), i + 8 + n <= fim {
                    if nome == "LIST", n >= 4, let tipo = texto(b, i + 8, 4, .isoLatin1) { ver(tipo, i + 12, i + 8 + n, true) } else { ver(nome, i + 8, i + 8 + n, false) }
                    i += 8 + n + n % 2
                }
            }
            func importado(_ ini: Int, _ fim: Int) {
                var caminho: String?, pasta = false, textos: [String] = [], quadros: [String] = []
                filhos(ini, fim) { nome, a, z, lista in
                    if nome == "Als2", lista {
                        filhos(a, z) { n, x, y, _ in
                            guard n == "alas", let t = texto(b, x, y - x)?.trimmingCharacters(in: CharacterSet(charactersIn: "\0")),
                                  let j = try? JSONSerialization.jsonObject(with: Data(t.utf8)) as? [String: Any] else { return }
                            caminho = j["fullpath"] as? String; pasta = j["target_is_folder"] as? Bool ?? false
                        }
                    } else if caminho != nil, nome == "Utf8", textos.count < 2 { textos.append(texto(b, a, z - a) ?? "") }
                    else if nome == "StVc", lista { filhos(a, z) { n, x, y, _ in if n == "Utf8", let t = texto(b, x, y - x) { quadros.append(t) } } }
                }
                guard let c = caminho else { return }
                // sequência: a lista dos quadros, ou só o começo e o fim do nome quando a numeração não tem falhas
                r.append((c, !pasta ? nil : Serie(lista: quadros) ?? (textos.count == 2 && !textos[1].isEmpty ? Serie(inicio: textos[0], fim: textos[1]) : nil)))
            }
            func descer(_ ini: Int, _ fim: Int, _ nivel: Int) {
                filhos(ini, fim) { nome, a, z, lista in
                    guard lista, nome != "btdk", nivel < 200 else { return }   // btdk = texto, não segue a árvore
                    if nome == "Pin " { importado(a, z) } else { descer(a, z, nivel + 1) }
                }
            }
            descer(12, min(b.count, 8 + (u32(b, 4) ?? 0)), 0)
            return r
        }
    }

    /// Projeto do Premiere = XML compactado com gzip.
    private static func premiere(_ path: String) -> [String]? {
        let p = Process(), saida = Pipe()
        p.executableURL = URL(fileURLWithPath: "/usr/bin/gunzip")
        p.arguments = ["-c"]
        guard let f = FileHandle(forReadingAtPath: path) else { return nil }
        p.standardInput = f; p.standardOutput = saida; p.standardError = FileHandle.nullDevice
        guard (try? p.run()) != nil else { return nil }
        let d = saida.fileHandleForReading.readDataToEndOfFile()
        p.waitUntilExit()
        guard p.terminationStatus == 0 else { return nil }
        return capturar("<(?:ActualMediaFilePath|FilePath)>([^<]*)<", String(decoding: d, as: UTF8.self)).map(semEntidades)
    }

    /// Textos do C4D: tipo (0x82 texto, 0x83 arquivo), tamanho em bytes e UTF-16. Nome solto fica na pasta do projeto ou em tex.
    private static let midias: Set<String> = ["png", "jpg", "jpeg", "tif", "tiff", "exr", "hdr", "psd", "psb", "tga", "bmp", "mp4", "mov", "abc", "fbx", "obj", "c4d", "vdb", "ai", "svg", "wav", "aif", "mp3"]
    private static func c4d(_ d: Data, pasta: String) -> [String]? {
        d.withUnsafeBytes { b -> [String]? in
            guard achar("C4D", b, de: 0, ate: min(b.count, 16)) != nil else { return nil }
            var r: [String] = [], i = 0
            while i + 5 < b.count {
                guard b[i] == 0x82 || b[i] == 0x83, b[i + 1] == 0, b[i + 2] == 0, let n = u32(b, i + 1), n >= 10, n <= 4096, n % 2 == 0, i + 5 + n <= b.count,
                      let s = texto(b, i + 5, n, .utf16BigEndian), midias.contains(ext(s)), !s.contains("://") else { i += 1; continue }
                i += 5 + n
                if s.hasPrefix("/") { r.append(s); continue }
                let nome = s.replacingOccurrences(of: "\\", with: "/")
                let opcoes = ["\(pasta)/tex/\(nome)", "\(pasta)/\(nome)"]
                r.append(opcoes.first { FileManager.default.fileExists(atPath: $0) } ?? opcoes[0])
            }
            return r
        }
    }

    // MARK: - Texto

    private static func capturar(_ padrao: String, _ t: String) -> [String] {
        guard let re = try? NSRegularExpression(pattern: padrao) else { return [] }
        let ns = t as NSString
        return re.matches(in: t, range: NSRange(location: 0, length: ns.length)).compactMap { m in
            (1..<m.numberOfRanges).map { m.range(at: $0) }.first { $0.location != NSNotFound }.map { ns.substring(with: $0) }
        }
    }
    private static func semEntidades(_ s: String) -> String {
        [("&lt;", "<"), ("&gt;", ">"), ("&quot;", "\""), ("&apos;", "'"), ("&#39;", "'"), ("&amp;", "&")].reduce(s) { $0.replacingOccurrences(of: $1.0, with: $1.1) }
    }
}
