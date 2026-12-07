import AppKit
import Foundation
import PDFKit
import ImageIO
import UniformTypeIdentifiers

/// Versão leve (<= 1 MB) de um documento do iCloud, para guardar na nuvem do Tempo e abrir pelo celular.
/// Entre o PDF e a imagem do mesmo documento, usa o menor; se passar de 1 MB, recomprime (JPG menor ou PDF de páginas em JPG).
enum DocsLeves {
    static let limite = 1_000_000

    static func leve(path: String) -> (Data, String)? {
        let fm = FileManager.default
        let url = URL(fileURLWithPath: path)
        let base = url.deletingPathExtension()
        var cand: [URL] = []
        for e in ["pdf", "jpg", "jpeg", "png", "heic"] {
            let u = base.appendingPathExtension(e)
            if fm.fileExists(atPath: u.path) { cand.append(u) }
        }
        if cand.isEmpty, fm.fileExists(atPath: url.path) { cand = [url] }
        let tam: (URL) -> Int = { ((try? fm.attributesOfItem(atPath: $0.path)[.size]) as? NSNumber)?.intValue ?? Int.max }
        guard let melhor = cand.min(by: { tam($0) < tam($1) }), let dados = try? Data(contentsOf: melhor) else { return nil }
        let ext = melhor.pathExtension.lowercased()
        if dados.count <= limite {
            if ext == "pdf" { return (dados, "pdf") }
            if ext == "jpg" || ext == "jpeg" { return (dados, "jpg") }
        }
        if ext == "pdf" { return reduzirPDF(dados).map { ($0, "pdf") } }
        return reduzirImagem(dados).map { ($0, "jpg") }
    }

    private static func jpeg(_ img: CGImage, qualidade: CGFloat) -> Data? {
        let out = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(out, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: qualidade] as CFDictionary)
        return CGImageDestinationFinalize(dest) ? (out as Data) : nil
    }

    private static func reduzirImagem(_ dados: Data) -> Data? {
        guard let src = CGImageSourceCreateWithData(dados as CFData, nil) else { return nil }
        for (lado, q) in [(2000, 0.7), (1600, 0.6), (1300, 0.5), (1000, 0.45)] as [(Int, CGFloat)] {
            let op: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: lado]
            if let img = CGImageSourceCreateThumbnailAtIndex(src, 0, op as CFDictionary), let j = jpeg(img, qualidade: q), j.count <= limite { return j }
        }
        return nil
    }

    private static func reduzirPDF(_ dados: Data) -> Data? {
        guard let doc = PDFDocument(data: dados), !doc.isLocked, doc.pageCount > 0 else { return nil }
        for (lado, q) in [(1800, 0.7), (1500, 0.6), (1200, 0.5), (900, 0.45)] as [(CGFloat, CGFloat)] {
            let novo = PDFDocument()
            for i in 0..<doc.pageCount {
                guard let pg = doc.page(at: i) else { continue }
                let r = pg.bounds(for: .mediaBox)
                let k = lado / max(r.width, r.height)
                let size = NSSize(width: r.width * k, height: r.height * k)
                let img = pg.thumbnail(of: size, for: .mediaBox)
                guard let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil), let j = jpeg(cg, qualidade: q), let ni = NSImage(data: j), let np = PDFPage(image: ni) else { continue }
                novo.insert(np, at: novo.pageCount)
            }
            if let d = novo.dataRepresentation(), d.count <= limite { return d }
        }
        return nil
    }
}
