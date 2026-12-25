"""Importação das provas do Exame de Suficiência do CFC."""

import os
import sys

# O PyMuPDF precisa da MSVCP140.dll. Em Windows sem o Visual C++ instalado, ela vem do
# pacote msvc-runtime, que a deixa na raiz do ambiente virtual e não no caminho de busca.
if sys.platform == "win32" and os.path.exists(os.path.join(sys.prefix, "msvcp140.dll")):
    os.add_dll_directory(sys.prefix)
